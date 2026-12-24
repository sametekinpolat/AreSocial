import { describe, expect, it } from "vitest";
import { GET as panelRoute } from "@/app/api/v1/communities/[name]/moderation/route";
import type { Prisma } from "@/generated/prisma/client";
import { GET as reportsRoute } from "@/app/api/v1/communities/[name]/moderation/reports/route";
import { countReportQueue } from "@/lib/moderation/report-queue";
import { prisma } from "@/lib/prisma";
import { getCommunityReports, getPanelReports, getPlatformModerationOverview, reviewReport } from "@/lib/services/moderation";
import { waitingReportCounts } from "@/lib/services/report-alerts";
import { getPlatformReports, reviewPlatformReport } from "@/lib/services/reports";
import type { ModerationPanelResponse, ModerationReportsResponse, ModerationReportStatus, Page } from "@aresocial/shared/api";
import { REPORT_LIMITS } from "@aresocial/shared/validations/report";
import { ctx, errorCode, json, makeAppUser, request, tokenFor } from "./api-helpers";
import { expectFail, expectOk, makeCommunity, makeGlobalModerator, makeModerator } from "./factories";

/** The moderation queues with more reports than they list at once (#410). */

const { queuePageSize, queuePendingMax, queueHandledMax } = REPORT_LIMITS;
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

  const communityQueue = async (viewerId = owner.id) => getPanelReports(community.id, viewerId);

  /** Every page of a queue. */
  const walk = async <T>(load: (cursor: string | null) => Promise<Page<T>>) => {
    const pages: T[][] = [];
    for (let cursor: string | null = null; pages.length === 0 || cursor; ) {
      const page: Page<T> = await load(cursor);
      pages.push(page.items);
      cursor = page.nextCursor;
    }
    return pages;
  };
  const communityPages = (status: ModerationReportStatus, viewerId = owner.id) =>
    walk(async (cursor) => expectOk(await getCommunityReports(viewerId, community.id, { status, cursor })));
  const platformPages = (status: ModerationReportStatus, viewerId = globalMod.id) =>
    walk(async (cursor) => expectOk(await getPlatformReports(viewerId, { status, cursor })));
  return { owner, reporter, reported, globalMod, community, row, file, many, communityQueue, communityPages, platformPages };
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
    expect((await s.platformPages("PENDING")).map(ids)).toEqual([[old]]);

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

    const globalView = (await s.platformPages("PENDING")).flat();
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
    expect(ids((await s.platformPages("PENDING"))[0]!)).toEqual(all.slice(0, queuePageSize));
    expectOk(await reviewPlatformReport(s.globalMod.id, all[0]!, "resolve"));
    expect(ids((await s.platformPages("PENDING"))[0]!)).toEqual(all.slice(1, queuePageSize + 1));
    expect((await s.platformPages("RESOLVED")).map(ids)).toEqual([[all[0]]]);
  });
});

describe("pages of a moderation queue (#410)", () => {
  const sorted = (list: string[]) => [...list].sort();

  it("reach every pending report once, in order, across the groups and equal times", async () => {
    const s = await setup();
    const sameTime = (count: number, data: Partial<Prisma.ReportCreateManyInput>) =>
      s.file(...Array.from({ length: count }, () => s.row(5, data)));
    const urgent = await sameTime(queuePageSize + 3, { category: "VIOLENCE" });
    const others = await sameTime(queuePageSize + 4, {});
    const aboutOwner = await sameTime(queuePageSize + 5, { reportedUserId: s.owner.id, category: "VIOLENCE" });
    const expected = [...sorted(urgent), ...sorted(others), ...sorted(aboutOwner)];

    const pages = await s.communityPages("PENDING");
    expect(pages.map((p) => p.length)).toEqual([queuePageSize, queuePageSize, queuePageSize, 12]);
    expect(ids(pages.flat())).toEqual(expected);
    // The reporter stays hidden on every page.
    const own = pages.flat().filter((r) => r.aboutYou);
    expect(own).toHaveLength(aboutOwner.length);
    expect(own.every((r) => r.reporter === null)).toBe(true);
    expect(pages.flat().filter((r) => !r.aboutYou).every((r) => r.reporter?.id === s.reporter.id)).toBe(true);

    const site = (await s.platformPages("PENDING")).flat();
    expect(ids(site)).toEqual([...sorted([...urgent, ...aboutOwner]), ...sorted(others)]);
  });

  it("end where a group ends exactly at a page, and offer no empty page", async () => {
    const s = await setup();
    const urgent = await s.many(queuePageSize, 0, { category: "VIOLENCE" });
    expect((await s.communityPages("PENDING")).map(ids)).toEqual([urgent]);
    const others = await s.many(queuePageSize, 100);
    expect((await s.communityPages("PENDING")).map(ids)).toEqual([urgent, others]);
  });

  it("list every handled report, newest first", async () => {
    const s = await setup();
    const resolved = await s.many(queueHandledMax * 2 + 1, 0, HANDLED);
    const dismissed = await s.many(2, 500, { status: "DISMISSED", platformStatus: "DISMISSED" });
    for (const pages of [s.communityPages, s.platformPages]) {
      expect(ids((await pages("RESOLVED")).flat())).toEqual([...resolved].reverse());
      expect(ids((await pages("DISMISSED")).flat())).toEqual([...dismissed].reverse());
    }
  });

  it("go on after the last report even when it was decided meanwhile, and new reports shift nothing", async () => {
    const s = await setup();
    const all = await s.many(queuePageSize + 5, 10);
    const first = expectOk(await getCommunityReports(s.owner.id, s.community.id, { status: "PENDING" }));
    expectOk(await reviewReport(s.owner.id, all[queuePageSize - 1]!, s.community.id, "dismiss"));
    await s.file(s.row(0, { category: "VIOLENCE" }));
    const second = expectOk(await getCommunityReports(s.owner.id, s.community.id, { status: "PENDING", cursor: first.nextCursor }));
    expect(ids(second.items)).toEqual(all.slice(queuePageSize));
    expect(second.counts.PENDING).toBe(all.length);
  });

  it("refuse a cursor from another community, status or queue", async () => {
    const s = await setup();
    const other = await makeCommunity(s.owner);
    await s.many(queuePageSize + 1, 0);
    const { nextCursor: cursor } = expectOk(await getCommunityReports(s.owner.id, s.community.id, { status: "PENDING" }));
    expect(cursor).not.toBeNull();
    expectFail(await getCommunityReports(s.owner.id, other.id, { status: "PENDING", cursor }), "INVALID");
    expectFail(await getCommunityReports(s.owner.id, s.community.id, { status: "RESOLVED", cursor }), "INVALID");
    expectFail(await getPlatformReports(s.globalMod.id, { status: "PENDING", cursor }), "INVALID");
  });

  it("are for the community's moderators only, on later pages too", async () => {
    const s = await setup();
    await s.many(queuePageSize + 1, 0);
    const path = (query = "") => `/api/v1/communities/${s.community.name}/moderation/reports${query}`;
    const get = async (user: Parameters<typeof tokenFor>[0], query?: string) =>
      reportsRoute(request(path(query), { token: await tokenFor(user) }), ctx({ name: s.community.name }));

    const first = await json<ModerationReportsResponse>(await get(s.owner), 200);
    expect(first.items).toHaveLength(queuePageSize);
    expect(first.counts).toEqual({ PENDING: queuePageSize + 1, RESOLVED: 0, DISMISSED: 0, aboutYou: 0 });
    const next = `?status=PENDING&cursor=${first.nextCursor}`;
    const second = await json<ModerationReportsResponse>(await get(s.owner, next), 200);
    expect(second).toMatchObject({ items: [expect.any(Object)], nextCursor: null });

    expect(await errorCode(await get(s.reporter), 403)).toBe("FORBIDDEN");
    expect(await errorCode(await get(s.reporter, next), 403)).toBe("FORBIDDEN");
    expect(await errorCode(await get(s.owner, "?status=OPEN"), 400)).toBe("INVALID");
    expect(await errorCode(await get(s.owner, `?status=RESOLVED&cursor=${first.nextCursor}`), 400)).toBe("INVALID");
    expectFail(await getPlatformReports(s.owner.id, { status: "PENDING" }), "FORBIDDEN");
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

    const counts = { PENDING: pending + 1, RESOLVED: queueHandledMax + 3, DISMISSED: 2, aboutYou: 1 };
    expect(await countReportQueue(s.community.id, s.owner.id)).toEqual(counts);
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
