import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import * as bus from "@/lib/realtime/bus";
import { reportComment, reportPost, reviewPlatformReport } from "@/lib/services/reports";
import { removeComment, removePost, resolveReportWithAction, reviewReport } from "@/lib/services/moderation";
import { settleReportAlerts } from "@/lib/services/report-alerts";
import { countUnreadNotifications, listNotifications } from "@/lib/services/notifications";
import type { ReportInput } from "@aresocial/shared/validations/report";
import {
  expectOk,
  join,
  makeComment,
  makeCommunity,
  makeGlobalModerator,
  makeModerator,
  makePost,
  makeUser,
} from "./factories";

/** Moderators hear about new reports (#146). */

async function setup() {
  const owner = await makeUser();
  const mod = await makeUser();
  const author = await makeUser();
  const reporter = await makeUser();
  const reporter2 = await makeUser();
  const globalMod = await makeUser();
  await makeGlobalModerator(globalMod);
  const community = await makeCommunity(owner);
  await makeModerator(mod, community);
  await join(author, community);
  const rule = await prisma.communityRule.create({ data: { communityId: community.id, title: "Be kind" } });
  const post = await makePost(author, community);
  const post2 = await makePost(author, community, "Second");
  const comment = await makeComment(author, post);
  return { owner, mod, author, reporter, reporter2, globalMod, community, rule, post, post2, comment };
}

const ruleReport = (ruleId: string): ReportInput => ({ category: "COMMUNITY_RULE", ruleId });
const SPAM: ReportInput = { category: "SPAM" };
const VIOLENCE: ReportInput = { category: "VIOLENCE", detail: "SOMEONE_ELSE" };

const alerts = async (user: { id: string }) =>
  (await listNotifications(user.id)).filter((n) => n.type === "REPORTS" || n.type === "URGENT_REPORT");

describe("who hears about a report", () => {
  it("tells every community moderator, in one alert per community, with a live count", async () => {
    const w = await setup();
    expectOk(await reportPost(w.reporter.id, w.post.id, ruleReport(w.rule.id)));
    expectOk(await reportPost(w.reporter2.id, w.post2.id, ruleReport(w.rule.id)));
    expectOk(await reportComment(w.reporter.id, w.comment.id, ruleReport(w.rule.id)));

    for (const mod of [w.owner, w.mod]) {
      const [alert, ...rest] = await alerts(mod);
      expect(rest).toHaveLength(0);
      expect(alert).toMatchObject({
        type: "REPORTS",
        isRead: false,
        reportCount: 3,
        communityName: w.community.name,
        siteWide: false,
        actorHandle: null,
        href: `/communities/${w.community.name}/moderation`,
      });
    }
    // Community-rule reports are the community's business only.
    expect(await alerts(w.globalMod)).toHaveLength(0);
    expect(await alerts(w.author)).toHaveLength(0);
  });

  it("also tells the global moderators about site-wide categories", async () => {
    const w = await setup();
    expectOk(await reportPost(w.reporter.id, w.post.id, SPAM));
    expect(await alerts(w.globalMod)).toEqual([
      expect.objectContaining({ type: "REPORTS", siteWide: true, reportCount: 1, href: "/moderation" }),
    ]);
    expect(await alerts(w.mod)).toEqual([expect.objectContaining({ type: "REPORTS", reportCount: 1 })]);
  });

  it("never tells a moderator about a report about themselves, or one they filed (#142)", async () => {
    const w = await setup();
    const modsComment = await makeComment(w.mod, w.post, "A moderator's comment");
    expectOk(await reportComment(w.reporter.id, modsComment.id, ruleReport(w.rule.id)));
    expectOk(await reportPost(w.owner.id, w.post.id, ruleReport(w.rule.id)));

    // The moderator's count leaves out the report about them. The owner got
    // no alert for their own report, but its count includes it: it still waits.
    expect(await alerts(w.mod)).toEqual([expect.objectContaining({ reportCount: 1 })]);
    expect(await alerts(w.owner)).toEqual([expect.objectContaining({ reportCount: 2 })]);
    const ownerAlert = await prisma.notification.findMany({ where: { userId: w.owner.id, type: "REPORTS" } });
    expect(ownerAlert).toHaveLength(1);
    // A report about a moderator also goes to the global moderators (#142).
    expect(await alerts(w.globalMod)).toEqual([expect.objectContaining({ siteWide: true, reportCount: 1 })]);
  });

  it("sends urgent categories one by one, naming the category but not the reporter", async () => {
    const w = await setup();
    expectOk(await reportPost(w.reporter.id, w.post.id, VIOLENCE));
    expectOk(await reportComment(w.reporter2.id, w.comment.id, { category: "SELF_HARM" }));

    const modAlerts = await alerts(w.mod);
    expect(modAlerts.map((a) => [a.type, a.reportCategory, a.actorHandle])).toEqual([
      ["URGENT_REPORT", "SELF_HARM", null],
      ["URGENT_REPORT", "VIOLENCE", null],
    ]);
    expect(await alerts(w.globalMod)).toEqual([
      expect.objectContaining({ type: "URGENT_REPORT", siteWide: true }),
      expect.objectContaining({ type: "URGENT_REPORT", siteWide: true }),
    ]);
    expect(await countUnreadNotifications(w.mod.id)).toBe(2);
  });
});

describe("when reports are handled", () => {
  it("brings an unread alert back to the top instead of adding another, and starts a new one once read", async () => {
    const w = await setup();
    expectOk(await reportPost(w.reporter.id, w.post.id, ruleReport(w.rule.id)));
    const [first] = await alerts(w.mod);
    await prisma.notification.update({ where: { id: first.id }, data: { isRead: true } });

    expectOk(await reportPost(w.reporter2.id, w.post2.id, ruleReport(w.rule.id)));
    const now = await alerts(w.mod);
    expect(now).toHaveLength(2);
    expect(now[0]).toMatchObject({ isRead: false, reportCount: 2 });
  });

  it("marks the alert read for every moderator once nothing is waiting", async () => {
    const w = await setup();
    expectOk(await reportPost(w.reporter.id, w.post.id, ruleReport(w.rule.id)));
    expectOk(await reportPost(w.reporter2.id, w.post2.id, ruleReport(w.rule.id)));
    const reports = await prisma.report.findMany({ where: { communityId: w.community.id }, orderBy: { createdAt: "asc" } });

    expectOk(await reviewReport(w.owner.id, reports[0].id, w.community.id, "dismiss"));
    expect(await alerts(w.mod)).toEqual([expect.objectContaining({ isRead: false, reportCount: 1 })]);

    expectOk(await resolveReportWithAction(w.owner.id, reports[1].id, w.community.id, "none"));
    expect(await alerts(w.mod)).toEqual([expect.objectContaining({ isRead: true, reportCount: 0 })]);
    expect(await countUnreadNotifications(w.owner.id)).toBe(0);
  });

  it("marks waiting and urgent alerts read when the content is removed directly (#456)", async () => {
    const w = await setup();
    expectOk(await reportPost(w.reporter.id, w.post.id, ruleReport(w.rule.id)));
    expectOk(await reportComment(w.reporter.id, w.comment.id, VIOLENCE));
    expect(await countUnreadNotifications(w.mod.id)).toBe(2);

    expectOk(await removePost(w.owner.id, w.post.id, w.community.id));
    // The comment's report is about something else.
    expect((await alerts(w.mod)).filter((a) => !a.isRead).map((a) => a.type).sort()).toEqual(["REPORTS", "URGENT_REPORT"]);

    expectOk(await removeComment(w.owner.id, w.comment.id, w.community.id));
    for (const mod of [w.mod, w.owner]) expect((await alerts(mod)).every((a) => a.isRead)).toBe(true);
    // The global moderators still have to decide on the urgent one.
    expect((await alerts(w.globalMod)).map((a) => a.isRead)).toEqual([false]);
  });

  it("marks an urgent alert read when its report is handled, on each side", async () => {
    const w = await setup();
    expectOk(await reportPost(w.reporter.id, w.post.id, VIOLENCE));
    const report = await prisma.report.findFirstOrThrow({ where: { postId: w.post.id } });

    expectOk(await reviewReport(w.mod.id, report.id, w.community.id, "dismiss"));
    expect(await alerts(w.owner)).toEqual([expect.objectContaining({ type: "URGENT_REPORT", isRead: true })]);
    // The global moderators still have to decide.
    expect(await alerts(w.globalMod)).toEqual([expect.objectContaining({ isRead: false })]);

    expectOk(await reviewPlatformReport(w.globalMod.id, report.id, "resolve"));
    expect(await alerts(w.globalMod)).toEqual([expect.objectContaining({ isRead: true })]);
  });

  it("signals everyone whose alert is read or has a new number, so open lists follow (#380)", async () => {
    const w = await setup();
    expectOk(await reportPost(w.reporter.id, w.post.id, ruleReport(w.rule.id)));
    expectOk(await reportPost(w.reporter2.id, w.post2.id, ruleReport(w.rule.id)));
    const reports = await prisma.report.findMany({ where: { communityId: w.community.id }, orderBy: { createdAt: "asc" } });
    const signal = vi.spyOn(bus, "signalUnread");
    const signalled = () => [...new Set(signal.mock.calls.flatMap(([ids]) => ids))].sort();
    const mods = [w.owner.id, w.mod.id].sort();

    // One left: still unread, with a new number.
    expectOk(await reviewReport(w.owner.id, reports[0].id, w.community.id, "dismiss"));
    expect(signalled()).toEqual(mods);

    signal.mockClear();
    expectOk(await reviewReport(w.owner.id, reports[1].id, w.community.id, "dismiss"));
    expect(signalled()).toEqual(mods);

    // Nothing changed for anyone.
    signal.mockClear();
    await settleReportAlerts(w.community.id);
    expect(signalled()).toEqual([]);
    signal.mockRestore();
  });
});
