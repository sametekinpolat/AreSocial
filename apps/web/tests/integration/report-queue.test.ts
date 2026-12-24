import { describe, expect, it } from "vitest";
import { GET as panelRoute } from "@/app/api/v1/communities/[name]/moderation/route";
import type { Prisma } from "@/generated/prisma/client";
import { countReportQueue } from "@/lib/moderation/report-queue";
import { prisma } from "@/lib/prisma";
import { getModerationPanel, getPlatformModerationOverview, reviewReport } from "@/lib/services/moderation";
import { waitingReportCounts } from "@/lib/services/report-alerts";
import { getPlatformReports, reviewPlatformReport } from "@/lib/services/reports";
import type { ModerationPanelResponse } from "@aresocial/shared/api";
import { REPORT_LIMITS } from "@aresocial/shared/validations/report";
import { ctx, json, makeAppUser, request, tokenFor } from "./api-helpers";
import { expectOk, makeCommunity, makeGlobalModerator, makeModerator } from "./factories";

/** The moderation queues with more reports than they list at once (#410). */

const { queuePendingMax, queueHandledMax } = REPORT_LIMITS;
const MINUTE = 60_000;
const START = Date.parse("2026-12-01T08:00:00.000Z");
const at = (minute: number) => new Date(START + minute * MINUTE);

async function setup() {
  const owner = await makeAppUser();
  const reporter = await makeAppUser();
  const reported = await makeAppUser();
  const globalMod = await makeAppUser();
  await makeGlobalModerator(globalMod);
  const community = await makeCommunity(owner);

  /** A site-wide report, in the community's queue and the global one, filed `minute` minutes in. */
  const row = (minute: number, data: Partial<Prisma.ReportCreateManyInput> = {}): Prisma.ReportCreateManyInput => ({
    reporterId: reporter.id,
    communityId: community.id,
    reportedUserId: reported.id,
    category: "SPAM",
    status: "PENDING",
    platformStatus: "PENDING",
    createdAt: at(minute),
    ...data,
  });
  const file = async (...rows: Prisma.ReportCreateManyInput[]) =>
    (await prisma.report.createManyAndReturn({ data: rows, select: { id: true } })).map((r) => r.id);
  const many = (count: number, from: number, data?: Partial<Prisma.ReportCreateManyInput>) =>
    file(...Array.from({ length: count }, (_, i) => row(from + i, data)));

  const communityQueue = async (viewerId = owner.id) => (await getModerationPanel(community.id, viewerId)).reports;
  const platformQueue = async (viewerId = globalMod.id) => expectOk(await getPlatformReports(viewerId));
  return { owner, reporter, reported, globalMod, community, row, file, many, communityQueue, platformQueue };
}

const ids = (reports: { id: string }[]) => reports.map((r) => r.id);
const HANDLED = { status: "RESOLVED", platformStatus: "RESOLVED" } as const;

describe("the order of a moderation queue (#410)", () => {
  it("lists an old pending report behind more than 100 newer handled ones", async () => {
    const s = await setup();
    const [old] = await s.many(1, 0);
    const handled = await s.many(queuePendingMax + 5, 10, HANDLED);
    const newest = handled.slice(-queueHandledMax).reverse();

    expect(ids(await s.communityQueue())).toEqual([old, ...newest]);
    expect(ids(await s.platformQueue())).toEqual([old, ...newest]);

    // Installed apps filter this same list.
    const data = await json<ModerationPanelResponse>(
      await panelRoute(request(`/api/v1/communities/${s.community.name}/moderation`, { token: await tokenFor(s.owner) }), ctx({ name: s.community.name })),
      200
    );
    expect(data.pendingReports).toBe(1);
    expect(ids(data.reports.filter((r) => r.status === "PENDING"))).toEqual([old]);
    expect(data.reports.filter((r) => r.status === "RESOLVED")).toHaveLength(queueHandledMax);
  });

  it("puts urgent reports first, then the oldest, and those about the viewer last", async () => {
    const s = await setup();
    const aboutViewers = { communityId: s.community.id };
    const [aboutOwner, aboutGlobal, rule, spam, lateUrgent, earlyUrgent] = await s.file(
      s.row(0, { ...aboutViewers, reportedUserId: s.owner.id, category: "VIOLENCE" }),
      s.row(1, { ...aboutViewers, reportedUserId: s.globalMod.id, category: "VIOLENCE" }),
      s.row(2, { category: null, customReason: "Community rule" }),
      s.row(3),
      s.row(9, { category: "SELF_HARM" }),
      s.row(8, { category: "VIOLENCE" })
    );

    const ownerView = await s.communityQueue();
    expect(ids(ownerView)).toEqual([aboutGlobal, earlyUrgent, lateUrgent, rule, spam, aboutOwner]);
    expect(ownerView.at(-1)).toMatchObject({ aboutYou: true, reporter: null });

    const globalView = await s.platformQueue();
    expect(ids(globalView)).toEqual([aboutOwner, earlyUrgent, lateUrgent, rule, spam, aboutGlobal]);
    expect(globalView.at(-1)).toMatchObject({ aboutYou: true, reporter: null });
  });

  it("brings up the next pending reports as the first ones are handled", async () => {
    const s = await setup();
    const all = await s.many(queuePendingMax + 2, 0);
    expect(ids(await s.communityQueue())).toEqual(all.slice(0, queuePendingMax));

    expectOk(await reviewReport(s.owner.id, all[0]!, s.community.id, "dismiss"));
    expect(ids(await s.communityQueue())).toEqual([...all.slice(1, queuePendingMax + 1), all[0]]);

    // The site-wide side is decided apart, and moves up the same way.
    expect(ids(await s.platformQueue())).toEqual(all.slice(0, queuePendingMax));
    expectOk(await reviewPlatformReport(s.globalMod.id, all[0]!, "resolve"));
    expect(ids(await s.platformQueue())).toEqual([...all.slice(1, queuePendingMax + 1), all[0]]);
  });
});

describe("queue counts (#410)", () => {
  it("count every report, and match the alert above 100", async () => {
    const s = await setup();
    const pending = queuePendingMax + 7;
    await s.many(pending, 0);
    await s.many(queueHandledMax + 3, 500, HANDLED);
    await s.many(2, 900, { status: "DISMISSED", platformStatus: "DISMISSED" });
    // Not in the main count, like in the alert.
    await s.file(s.row(1, { reportedUserId: s.owner.id }), s.row(1, { reportedUserId: s.globalMod.id }));

    const counts = { PENDING: pending + 1, RESOLVED: queueHandledMax + 3, DISMISSED: 2 };
    expect((await getModerationPanel(s.community.id, s.owner.id)).reportCounts).toEqual(counts);
    expect(await countReportQueue(null, s.globalMod.id)).toEqual(counts);
    expect((await waitingReportCounts(s.owner.id, [s.community.id])).get(s.community.id)).toBe(counts.PENDING);
    expect((await waitingReportCounts(s.globalMod.id, [null])).get(null)).toBe(counts.PENDING);
  });
});

describe("the communities on /moderation (#410)", () => {
  it("lists an old community with open reports above 100 newer ones", async () => {
    const s = await setup();
    await prisma.community.update({ where: { id: s.community.id }, data: { createdAt: at(0) } });
    await prisma.community.createMany({
      data: Array.from({ length: 105 }, (_, i) => ({ name: `newer_${i}`, ownerId: s.owner.id, createdAt: at(10 + i) })),
    });
    await s.many(3, 0);

    const overview = await getPlatformModerationOverview(s.globalMod.id);
    expect(overview).toHaveLength(100);
    expect(overview[0]).toMatchObject({ name: s.community.name, pendingReports: 3 });
    expect(overview[1]).toMatchObject({ name: "newer_104", pendingReports: 0 });
  });
});

describe("two moderators deciding the same report at once (#410)", () => {
  it("keeps the first decision, with one log entry", async () => {
    const s = await setup();
    const other = await makeAppUser();
    await makeModerator(other, s.community);
    for (const id of await s.many(8, 0)) {
      const [resolved, dismissed] = await Promise.all([
        reviewReport(s.owner.id, id, s.community.id, "resolve"),
        reviewReport(other.id, id, s.community.id, "dismiss"),
      ]);
      expect([resolved.ok, dismissed.ok].sort()).toEqual([false, true]);
      expect(resolved.ok ? dismissed : resolved).toMatchObject({ code: "CONFLICT" });
      const { status } = await prisma.report.findUniqueOrThrow({ where: { id } });
      expect(status).toBe(resolved.ok ? "RESOLVED" : "DISMISSED");
    }
    expect((await prisma.modLog.findMany()).filter((l) => /REPORT$/.test(l.action))).toHaveLength(8);
  });
});
