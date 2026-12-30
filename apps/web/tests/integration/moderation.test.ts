import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { getModerationContext } from "@/lib/moderation/permissions";
import { createComment, deleteComment } from "@/lib/services/comments";
import { reportComment, reportPost } from "@/lib/services/reports";
import type { Prisma } from "@/generated/prisma/client";
import { createPost, deletePost } from "@/lib/services/posts";
import { leaveCommunity, reorderRules } from "@/lib/services/communities";
import { createEvent, setRsvp } from "@/lib/services/events";
import { MOD_REASON_MAX, MUTE_LIMITS } from "@aresocial/shared/moderation";
import { RULE_LIMITS } from "@aresocial/shared/validations/community";
import { getPanelContent } from "@/lib/services/moderated-content";
import {
  assignModerator,
  deleteCommunity,
  deleteRule,
  getModerationPanel,
  getPanelReports,
  getPlatformModerationOverview,
  removeComment,
  removeModerator,
  removePost,
  resolveReportWithAction,
  restrictUser,
  reviewReport,
  revokeRestriction,
  setCommunityOpen,
  setPostLinkPreviewHidden,
  setPostPinned,
  transferOwnership,
  updateModeratorPermissions,
  updateRule,
} from "@/lib/services/moderation";
import {
  ALL_PERMISSIONS,
  expectFail,
  expectOk,
  hoursFromNow,
  join,
  makeComment,
  makeCommunity,
  makeGlobalModerator,
  makeImageUpload,
  makeModerator,
  makePost,
  makeUser,
} from "./factories";

/**
 * A community with one of every role:
 * owner, global moderator, a moderator per permission, a flagless
 * moderator, an ordinary member and an outsider.
 */
async function world() {
  const owner = await makeUser({ username: "owner" });
  const community = await makeCommunity(owner, "arel");
  const globalMod = await makeUser({ username: "global" });
  const postsMod = await makeUser({ username: "posts_mod" });
  const restrictMod = await makeUser({ username: "restrict_mod" });
  const settingsMod = await makeUser({ username: "settings_mod" });
  const flaglessMod = await makeUser({ username: "flagless_mod" });
  const fullMod = await makeUser({ username: "full_mod" });
  const member = await makeUser({ username: "member" });
  const outsider = await makeUser({ username: "outsider" });

  await makeGlobalModerator(globalMod);
  await makeModerator(postsMod, community, { canManagePosts: true });
  await makeModerator(restrictMod, community, { canRestrictUsers: true });
  await makeModerator(settingsMod, community, { canManageSettings: true });
  await makeModerator(flaglessMod, community);
  await makeModerator(fullMod, community, ALL_PERMISSIONS);
  await join(member, community);

  return { community, owner, globalMod, postsMod, restrictMod, settingsMod, flaglessMod, fullMod, member, outsider };
}

/** The panel as `viewer` gets it, on the page and in the API. */
const panelFor = async (viewer: { id: string }, community: { id: string }) =>
  getModerationPanel(community.id, await getModerationContext(viewer.id, community.id));

const contentFor = async (viewer: { id: string }, community: { id: string }) =>
  getPanelContent(community.id, await getModerationContext(viewer.id, community.id));

const modLogActions = async () => (await prisma.modLog.findMany({ orderBy: { createdAt: "asc" } })).map((l) => l.action);

describe("removing and pinning content", () => {
  it("lets owners, global mods and post moderators remove posts, and logs it", async () => {
    const w = await world();
    for (const actor of [w.owner, w.globalMod, w.postsMod, w.fullMod]) {
      const post = await makePost(w.member, w.community);
      expectOk(await removePost(actor.id, post.id, w.community.id, "off-topic"));
      expect(await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).toMatchObject({
        status: "REMOVED",
        isDeleted: true,
      });
    }
    expect(await modLogActions()).toEqual(Array(4).fill("REMOVE_POST"));
  });

  it("refuses everyone else", async () => {
    const w = await world();
    const post = await makePost(w.member, w.community);
    for (const actor of [w.restrictMod, w.settingsMod, w.flaglessMod, w.member, w.outsider]) {
      expectFail(await removePost(actor.id, post.id, w.community.id), "FORBIDDEN");
      expectFail(await setPostPinned(actor.id, post.id, w.community.id, true), "FORBIDDEN");
    }
    expect((await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).isDeleted).toBe(false);
    expect(await prisma.modLog.count()).toBe(0);
  });

  it("refuses content from another community", async () => {
    const w = await world();
    const elsewhere = await makeCommunity(w.member, "elsewhere");
    const post = await makePost(w.member, elsewhere);
    const comment = await makeComment(w.member, post);

    expectFail(await removePost(w.postsMod.id, post.id, w.community.id), "INVALID");
    expectFail(await removeComment(w.postsMod.id, comment.id, w.community.id), "INVALID");
    expectFail(await setPostPinned(w.postsMod.id, post.id, w.community.id, true), "INVALID");
  });

  it("removes comments as moderator-removed", async () => {
    const w = await world();
    const comment = await makeComment(w.member, await makePost(w.member, w.community));

    expectFail(await removeComment(w.settingsMod.id, comment.id, w.community.id), "FORBIDDEN");
    expectOk(await removeComment(w.postsMod.id, comment.id, w.community.id));
    expectFail(await removeComment(w.postsMod.id, comment.id, w.community.id), "NOT_FOUND");

    expect(await prisma.comment.findUniqueOrThrow({ where: { id: comment.id } })).toMatchObject({
      isDeleted: true,
      removedByMod: true,
    });
  });

  it("pins and unpins posts", async () => {
    const w = await world();
    const post = await makePost(w.member, w.community);

    expectOk(await setPostPinned(w.postsMod.id, post.id, w.community.id, true));
    expect((await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).isPinned).toBe(true);
    expectOk(await setPostPinned(w.postsMod.id, post.id, w.community.id, false));
    expect(await modLogActions()).toEqual(["PIN_POST", "UNPIN_POST"]);
  });
});

describe("restricting users", () => {
  const mute = (communityId: string, targetUsername: string, days?: number) => ({
    targetUsername,
    communityId,
    type: "MUTE" as const,
    reason: "cool off",
    days,
  });
  const ban = (communityId: string, targetUsername: string) => ({
    targetUsername,
    communityId,
    type: "BAN" as const,
    reason: "Spam",
  });

  it("only lets users with canRestrictUsers mute or ban", async () => {
    const w = await world();
    for (const actor of [w.postsMod, w.settingsMod, w.flaglessMod, w.outsider]) {
      expectFail(await restrictUser(actor.id, ban(w.community.id, "member")), "FORBIDDEN");
    }
    expectOk(await restrictUser(w.restrictMod.id, mute(w.community.id, "@member")));
    expectOk(await restrictUser(w.globalMod.id, ban(w.community.id, "u/member")));
    expect(await modLogActions()).toEqual(["MUTE_USER", "BAN_USER"]);
  });

  it("a ban stops posting and commenting; revoking it lets the user back", async () => {
    const w = await world();
    const post = await makePost(w.owner, w.community);
    expectOk(await restrictUser(w.owner.id, ban(w.community.id, "member")));

    expectFail(await createPost(w.member.id, { title: "Hello", body: "", communityId: w.community.id }), "FORBIDDEN");
    expectFail(await createComment(w.member.id, { postId: post.id, body: "Hi" }), "FORBIDDEN");

    const restriction = await prisma.communityRestriction.findFirstOrThrow();
    expect(restriction.expiresAt).toBeNull();
    expectFail(await revokeRestriction(w.postsMod.id, restriction.id, w.community.id), "FORBIDDEN");
    expectOk(await revokeRestriction(w.restrictMod.id, restriction.id, w.community.id));

    expectOk(await createComment(w.member.id, { postId: post.id, body: "Hi again" }));
    expect(await modLogActions()).toEqual(["BAN_USER", "UNBAN_USER"]);
  });

  it("a mute stops commenting and posting until it ends (#400)", async () => {
    const w = await world();
    const post = await makePost(w.owner, w.community);
    const before = Date.now();
    expectOk(await restrictUser(w.owner.id, mute(w.community.id, "member", 3)));

    // The server's clock decides when it ends (#416), and the log says the same.
    const { expiresAt } = await prisma.communityRestriction.findFirstOrThrow();
    const threeDays = 3 * 24 * 3_600_000;
    expect(expiresAt!.getTime()).toBeGreaterThanOrEqual(before + threeDays);
    expect(expiresAt!.getTime()).toBeLessThanOrEqual(Date.now() + threeDays);
    expect((await prisma.modLog.findFirstOrThrow()).details).toMatchObject({ expiresAt: expiresAt!.toISOString() });
    expectFail(await createComment(w.member.id, { postId: post.id, body: "Hi" }), "FORBIDDEN");
    expectFail(await createPost(w.member.id, { title: "Still here", body: "", communityId: w.community.id }), "FORBIDDEN");
  });

  it("refuses self-restriction, unknown users and duplicates", async () => {
    const w = await world();
    expectFail(await restrictUser(w.owner.id, ban(w.community.id, "owner")), "INVALID");
    expectFail(await restrictUser(w.owner.id, ban(w.community.id, "ghost")), "NOT_FOUND");
    expectOk(await restrictUser(w.owner.id, ban(w.community.id, "member")));
    expectFail(await restrictUser(w.owner.id, ban(w.community.id, "member")), "CONFLICT");
    // A ban and a mute are tracked separately.
    expectOk(await restrictUser(w.owner.id, mute(w.community.id, "member")));
  });

  it("does not revoke restrictions through another community", async () => {
    const w = await world();
    const elsewhere = await makeCommunity(w.outsider, "elsewhere");
    await join(w.member, elsewhere);
    expectOk(await restrictUser(w.outsider.id, ban(elsewhere.id, "member")));
    const restriction = await prisma.communityRestriction.findFirstOrThrow();

    expectFail(await revokeRestriction(w.owner.id, restriction.id, w.community.id), "INVALID");
  });
});

describe("input no form sends (#416)", () => {
  const long = "x".repeat(MOD_REASON_MAX + 1);

  it("is refused by every moderation service, and changes and logs nothing", async () => {
    const w = await world();
    const place = w.community.id;
    const post = await makePost(w.member, w.community);
    await prisma.post.update({ where: { id: post.id }, data: { linkUrl: "https://example.test/" } });
    const comment = await makeComment(w.member, post);
    expectOk(await reportComment(w.outsider.id, comment.id, { category: "HATE" }));
    const report = await prisma.report.findFirstOrThrow();
    const rule = await prisma.communityRule.create({ data: { communityId: place, title: "Be kind", displayOrder: 7 } });
    const state = () =>
      Promise.all([
        prisma.post.findMany(),
        prisma.comment.findMany(),
        prisma.report.findMany(),
        prisma.communityRule.findMany(),
        prisma.communityRestriction.findMany(),
        prisma.modLog.findMany(),
        prisma.community.findMany(),
      ]);
    const before = await state();

    const restrict = (extra: object) => restrictUser(w.owner.id, { targetUsername: "member", communityId: place, type: "MUTE", ...extra });
    const attempts: Record<string, () => Promise<{ ok: boolean }>> = {
      "a long removal reason": () => removePost(w.owner.id, post.id, place, long),
      "a long comment removal reason": () => removeComment(w.owner.id, comment.id, place, long),
      "a long closing reason": () => setCommunityOpen(w.owner.id, place, false, long),
      "an unknown report action": () => resolveReportWithAction(w.owner.id, report.id, place, "mute_99d", "Rude"),
      "a missing report action": () => resolveReportWithAction(w.owner.id, report.id, place, undefined),
      "a reason that isn't text": () => resolveReportWithAction(w.owner.id, report.id, place, "none", { a: 1 }),
      "a long mute reason": () => restrict({ reason: long }),
      "a mute of too few days": () => restrict({ days: MUTE_LIMITS.daysMin - 1 }),
      "a mute of too many days": () => restrict({ days: MUTE_LIMITS.daysMax + 1 }),
      "a mute until a date": () => restrict({ days: "2020-01-01T00:00:00Z" }),
      "an unknown restriction": () => restrict({ type: "WARN" }),
      "a username that isn't text": () => restrict({ targetUsername: { not: "" } }),
      "a pin that isn't on or off": () => setPostPinned(w.owner.id, post.id, place, { set: true }),
      "a hidden preview that isn't on or off": () => setPostLinkPreviewHidden(w.owner.id, post.id, place, { set: true }),
      "a long rule title": () => updateRule(w.owner.id, rule.id, place, { title: "x".repeat(RULE_LIMITS.titleMax + 1) }),
      "a rule without a title": () => updateRule(w.owner.id, rule.id, place, { title: 5 }),
      "an order that isn't ids": () => reorderRules(w.owner.id, place, [{ not: "" }]),
      "an order that is too long": () => reorderRules(w.owner.id, place, Array(RULE_LIMITS.orderMax + 1).fill(rule.id)),
    };
    for (const [what, attempt] of Object.entries(attempts)) expect(await attempt(), what).toMatchObject({ ok: false, code: "INVALID" });

    expect(await state()).toEqual(before);
  });
});

describe("editing a rule (#677)", () => {
  it("changes the text, and keeps the rule's place and its reports", async () => {
    const w = await world();
    const place = w.community.id;
    const rule = await prisma.communityRule.create({ data: { communityId: place, title: "Be knid", description: "Old", displayOrder: 1 } });
    for (const [title, displayOrder] of [["First", 0], ["Last", 2]] as const) {
      await prisma.communityRule.create({ data: { communityId: place, title, displayOrder } });
    }
    const post = await makePost(w.member, w.community);
    expectOk(await reportPost(w.outsider.id, post.id, { category: "COMMUNITY_RULE", ruleId: rule.id }));

    expectOk(await updateRule(w.owner.id, rule.id, place, { title: " Be kind ", description: "" }));

    const rules = await prisma.communityRule.findMany({ orderBy: { displayOrder: "asc" } });
    expect(rules.map((r) => [r.title, r.description])).toEqual([["First", null], ["Be kind", null], ["Last", null]]);
    expect(rules[1]).toEqual({ ...rule, title: "Be kind", description: null });
    expect((await prisma.report.findFirstOrThrow()).ruleId).toBe(rule.id);
  });

  it("says so when the rule was deleted meanwhile", async () => {
    const w = await world();
    const rule = await prisma.communityRule.create({ data: { communityId: w.community.id, title: "Be kind" } });
    expectOk(await deleteRule(w.globalMod.id, rule.id, w.community.id));
    expect(await updateRule(w.owner.id, rule.id, w.community.id, { title: "Be kinder" })).toMatchObject({ code: "NOT_FOUND", error: "Rule not found." });
  });
});

describe("reports", () => {
  async function reported() {
    const w = await world();
    const post = await makePost(w.owner, w.community);
    const comment = await makeComment(w.member, post, "rude words");
    expectOk(await reportComment(w.outsider.id, comment.id, { category: "HATE", note: "rude" }));
    const report = await prisma.report.findFirstOrThrow();
    return { ...w, post, comment, report };
  }

  it("lets any moderator resolve or dismiss a report once", async () => {
    const w = await reported();

    expectFail(await reviewReport(w.member.id, w.report.id, w.community.id, "dismiss"), "FORBIDDEN");
    expectOk(await reviewReport(w.flaglessMod.id, w.report.id, w.community.id, "dismiss"));
    expectFail(await reviewReport(w.owner.id, w.report.id, w.community.id, "resolve"), "CONFLICT");

    expect((await prisma.report.findUniqueOrThrow({ where: { id: w.report.id } })).status).toBe("DISMISSED");
    expect(await modLogActions()).toEqual(["DISMISS_REPORT"]);
  });

  it("refuses reports from another community", async () => {
    const w = await reported();
    const elsewhere = await makeCommunity(w.outsider, "elsewhere");
    expectFail(await reviewReport(w.outsider.id, w.report.id, elsewhere.id, "resolve"), "INVALID");
  });

  it("resolving with a 7-day mute removes the comment and mutes its author", async () => {
    const w = await reported();
    const before = Date.now();

    expectOk(await resolveReportWithAction(w.fullMod.id, w.report.id, w.community.id, "mute_7d", "rude"));

    expect((await prisma.report.findUniqueOrThrow({ where: { id: w.report.id } })).status).toBe("RESOLVED");
    expect(await prisma.comment.findUniqueOrThrow({ where: { id: w.comment.id } })).toMatchObject({
      isDeleted: true,
      removedByMod: true,
    });
    const restriction = await prisma.communityRestriction.findFirstOrThrow();
    expect(restriction).toMatchObject({ userId: w.member.id, type: "MUTE", moderatorId: w.fullMod.id });
    const sevenDays = 7 * 24 * 3_600_000;
    expect(restriction.expiresAt!.getTime() - before).toBeGreaterThanOrEqual(sevenDays - 60_000);
    expect(restriction.expiresAt!.getTime() - before).toBeLessThanOrEqual(sevenDays + 60_000);
    expect(await modLogActions()).toEqual(expect.arrayContaining(["REMOVE_COMMENT", "RESOLVE_REPORT", "MUTE_USER"]));
  });

  it("resolving a post report removes the post and closes other reports about it", async () => {
    const w = await reported();
    const post = await makePost(w.member, w.community);
    expectOk(await reportPost(w.outsider.id, post.id, { category: "SPAM" }));
    expectOk(await reportPost(w.owner.id, post.id, { category: "SPAM" }));
    const [first, second] = await prisma.report.findMany({ where: { postId: post.id }, orderBy: { createdAt: "asc" } });

    // Removing a post needs canManagePosts.
    expectFail(await resolveReportWithAction(w.flaglessMod.id, first.id, w.community.id, "none"), "FORBIDDEN");
    expectOk(await resolveReportWithAction(w.postsMod.id, first.id, w.community.id, "none"));

    expect(await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).toMatchObject({
      status: "REMOVED",
      isDeleted: true,
    });
    expect((await prisma.report.findUniqueOrThrow({ where: { id: second.id } })).status).toBe("RESOLVED");
    // The comment report is about something else and stays open.
    expect((await prisma.report.findUniqueOrThrow({ where: { id: w.report.id } })).status).toBe("PENDING");
    expect(await modLogActions()).toEqual(["REMOVE_POST", "RESOLVE_REPORT"]);
  });

  it.each(["restrictMod", "settingsMod", "flaglessMod"] as const)("refuses to remove a reported comment for the %s, and changes nothing (#407)", async (role) => {
    const w = await reported();

    for (const action of role === "restrictMod" ? (["none", "mute_1d", "ban"] as const) : (["none"] as const)) {
      const result = await resolveReportWithAction(w[role].id, w.report.id, w.community.id, action);
      expectFail(result, "FORBIDDEN");
      expect(result).toMatchObject({ error: expect.stringContaining("permission to remove comments") });
    }

    expect(await prisma.comment.findUniqueOrThrow({ where: { id: w.comment.id } })).toMatchObject({ isDeleted: false, removedByMod: false });
    expect((await prisma.report.findUniqueOrThrow({ where: { id: w.report.id } })).status).toBe("PENDING");
    expect(await prisma.communityRestriction.count()).toBe(0);
    expect(await modLogActions()).toEqual([]);
  });

  it.each(["postsMod", "fullMod", "owner", "globalMod"] as const)("lets the %s remove a reported comment (#407)", async (role) => {
    const w = await reported();
    expectOk(await resolveReportWithAction(w[role].id, w.report.id, w.community.id, "none"));
    expect((await prisma.comment.findUniqueOrThrow({ where: { id: w.comment.id } })).removedByMod).toBe(true);
    expect(await modLogActions()).toEqual(["REMOVE_COMMENT", "RESOLVE_REPORT"]);
  });

  it("resolves a report about a person without canManagePosts (#407)", async () => {
    const w = await world();
    const report = await prisma.report.create({
      data: { reporterId: w.outsider.id, communityId: w.community.id, reportedUserId: w.member.id, category: "SPAM" },
    });
    expectOk(await resolveReportWithAction(w.restrictMod.id, report.id, w.community.id, "mute_1d"));
    expect(await modLogActions()).toEqual(["RESOLVE_REPORT", "MUTE_USER"]);
  });

  it("needs canRestrictUsers to mute or ban, but not to just resolve", async () => {
    const w = await reported();

    expectFail(await resolveReportWithAction(w.postsMod.id, w.report.id, w.community.id, "ban"), "FORBIDDEN");
    expectOk(await resolveReportWithAction(w.postsMod.id, w.report.id, w.community.id, "none"));
    expect(await prisma.communityRestriction.count()).toBe(0);
  });

  it("bans permanently and refuses a second ban", async () => {
    const w = await reported();
    expectOk(await restrictUser(w.owner.id, { targetUsername: "member", communityId: w.community.id, type: "BAN", reason: "Spam" }));

    expectFail(await resolveReportWithAction(w.owner.id, w.report.id, w.community.id, "ban"), "CONFLICT");
    expect((await prisma.report.findUniqueOrThrow({ where: { id: w.report.id } })).status).toBe("PENDING");
  });

  it("shows up in the moderation panel and the platform overview", async () => {
    const w = await reported();
    const quiet = await makeCommunity(w.owner, "quiet");

    const [panel, reports] = await Promise.all([panelFor(w.owner, w.community), getPanelReports(w.community.id, w.owner.id)]);
    expect(reports).toEqual([expect.objectContaining({ id: w.report.id, status: "PENDING" })]);
    expect(panel.moderators).toHaveLength(6);

    const overview = await getPlatformModerationOverview(w.globalMod.id);
    expect(overview.map((c) => [c.name, c.pendingReports])).toEqual([
      ["arel", 1],
      [quiet.name, 0],
    ]);
  });

  it("loads only the lists each permission covers (#470)", async () => {
    const w = await reported();
    const post = await makePost(w.member, w.community);
    const comment = await makeComment(w.member, post);
    expectOk(await deleteComment(w.member.id, comment.id));
    expectOk(await restrictUser(w.owner.id, { targetUsername: "outsider", communityId: w.community.id, type: "BAN", reason: "Spam" }));
    await prisma.communityRule.create({ data: { communityId: w.community.id, title: "Be kind", description: "", displayOrder: 0 } });
    await prisma.postFlair.create({ data: { communityId: w.community.id, name: "Exam" } });

    const posts = ["comments", "flairs", "posts"];
    const all = [...posts, "moderators", "restrictions", "rules"].sort();
    for (const [viewer, lists] of [
      [w.flaglessMod, []],
      [w.postsMod, posts],
      [w.restrictMod, ["restrictions"]],
      [w.settingsMod, ["rules"]],
      [w.fullMod, [...posts, "restrictions", "rules"].sort()],
      [w.owner, all],
      [w.globalMod, all],
    ] as const) {
      const { modLogs, ...panel } = { ...(await panelFor(viewer, w.community)), ...(await contentFor(viewer, w.community)) };
      const filled = Object.entries(panel).filter(([, list]) => list.length > 0).map(([name]) => name).sort();
      expect({ viewer: viewer.username, filled }).toEqual({ viewer: viewer.username, filled: lists });
      expect(modLogs.map((l) => l.action)).toContain("BAN_USER");
    }
  });

  it("counts each post's ready photos and each community's pending reports (#387)", async () => {
    const w = await reported();
    const photos = await makePost(w.owner, w.community, "Photos");
    const plain = await makePost(w.owner, w.community, "Plain");
    for (const status of ["READY", "READY", "FAILED"] as const) {
      const photo = await makeImageUpload(w.owner, { status });
      await prisma.media.update({ where: { id: photo.id }, data: { postId: photos.id } });
    }
    const { posts } = await contentFor(w.owner, w.community);
    expect(posts.find((p) => p.id === photos.id)?.mediaCount).toBe(2);
    expect(posts.find((p) => p.id === plain.id)?.mediaCount).toBe(0);

    // The busiest community comes first, and handled reports don't count.
    const busy = await makeCommunity(w.owner, "busy");
    const done = await makeCommunity(w.owner, "done");
    const report = (communityId: string, status: "PENDING" | "RESOLVED") => ({
      communityId,
      status,
      reporterId: w.owner.id,
      customReason: "Spam",
    });
    await prisma.report.createMany({
      data: [report(busy.id, "PENDING"), report(busy.id, "PENDING"), report(busy.id, "RESOLVED"), report(done.id, "RESOLVED")],
    });
    expect((await getPlatformModerationOverview(w.globalMod.id)).map((c) => [c.name, c.pendingReports])).toEqual([
      ["busy", 2],
      ["arel", 1],
      ["done", 0],
    ]);
  });
});

describe("removing content directly closes its reports (#456)", () => {
  /** A post and a comment by the member, each with a site-wide and a rule-style report, and reports about other items. */
  async function reportedWorld() {
    const w = await world();
    const post = await makePost(w.member, w.community);
    const comment = await makeComment(w.member, await makePost(w.owner, w.community), "rude words");
    const file = (target: { postId?: string; commentId?: string }, data: Partial<Prisma.ReportUncheckedCreateInput> = {}) =>
      prisma.report.create({
        data: { reporterId: w.outsider.id, communityId: w.community.id, reportedUserId: w.member.id, category: "SPAM", platformStatus: "PENDING", ...target, ...data },
      });
    return { ...w, post, comment, file };
  }
  const statuses = async (id: string) => {
    const { status, platformStatus } = await prisma.report.findUniqueOrThrow({ where: { id } });
    return [status, platformStatus];
  };
  const removal = () => prisma.modLog.findFirstOrThrow({ where: { action: { in: ["REMOVE_POST", "REMOVE_COMMENT"] } } });

  it.each(["post", "comment"] as const)("a community moderator closes the community's side for a %s, and nothing else", async (kind) => {
    const w = await reportedWorld();
    const [target, other] = kind === "post" ? [{ postId: w.post.id }, { commentId: w.comment.id }] : [{ commentId: w.comment.id }, { postId: w.post.id }];
    const siteWide = await w.file(target);
    const ruleOnly = await w.file(target, { platformStatus: null, reporterId: w.owner.id });
    const dismissed = await w.file(target, { status: "DISMISSED" });
    const elsewhere = await w.file(other);

    const result =
      kind === "post"
        ? await removePost(w.postsMod.id, w.post.id, w.community.id, "Spam")
        : await removeComment(w.postsMod.id, w.comment.id, w.community.id, "Spam");
    expect(result).toMatchObject({ ok: true, message: `${kind === "post" ? "Post" : "Comment"} removed. 2 reports closed.` });

    expect(await statuses(siteWide.id)).toEqual(["RESOLVED", "PENDING"]);
    expect(await statuses(ruleOnly.id)).toEqual(["RESOLVED", null]);
    expect(await statuses(dismissed.id)).toEqual(["DISMISSED", "PENDING"]);
    expect(await statuses(elsewhere.id)).toEqual(["PENDING", "PENDING"]);
    const { details } = await removal();
    expect(details).toMatchObject({ reason: "Spam" });
    expect((details as { closedReports: string[] }).closedReports.sort()).toEqual([siteWide.id, ruleOnly.id].sort());
  });

  it("a global moderator closes both sides, directly or from the community's queue", async () => {
    const w = await reportedWorld();
    const direct = await w.file({ postId: w.post.id });
    expect(await removePost(w.globalMod.id, w.post.id, w.community.id)).toMatchObject({ message: "Post removed. 1 report closed." });
    expect(await statuses(direct.id)).toEqual(["RESOLVED", "RESOLVED"]);

    const [first, second] = [await w.file({ commentId: w.comment.id }), await w.file({ commentId: w.comment.id }, { reporterId: w.owner.id })];
    expectOk(await resolveReportWithAction(w.globalMod.id, first.id, w.community.id, "none"));
    expect(await statuses(first.id)).toEqual(["RESOLVED", "RESOLVED"]);
    expect(await statuses(second.id)).toEqual(["RESOLVED", "RESOLVED"]);
  });

  it.each(["postsMod", "globalMod"] as const)("the %s can't close reports about themself by removing their own post", async (role) => {
    const w = await reportedWorld();
    if (role === "globalMod") await join(w.globalMod, w.community);
    const own = await makePost(w[role], w.community);
    const report = await w.file({ postId: own.id }, { reportedUserId: w[role].id, aboutModerator: true });
    expect(await removePost(w[role].id, own.id, w.community.id)).toMatchObject({ ok: true, message: "Post removed." });
    expect(await statuses(report.id)).toEqual(["PENDING", "PENDING"]);
    expect((await removal()).details).toEqual({ reason: null });
  });

  it("a profile's owner can't close reports that only the global moderators review", async () => {
    const w = await reportedWorld();
    await prisma.community.update({ where: { id: w.community.id }, data: { isUserProfile: true } });
    const byOwner = await w.file({ commentId: w.comment.id }, { communityId: null });
    const byTeam = await w.file({ postId: w.post.id }, { communityId: null });
    expect(await removeComment(w.owner.id, w.comment.id, w.community.id)).toMatchObject({ ok: true, message: "Comment removed." });
    expect(await statuses(byOwner.id)).toEqual(["PENDING", "PENDING"]);
    expectOk(await removePost(w.globalMod.id, w.post.id, w.community.id));
    expect(await statuses(byTeam.id)).toEqual(["RESOLVED", "RESOLVED"]);
  });

  it("leaves reports open when the author deletes the content, and when a comment's post is removed", async () => {
    const w = await reportedWorld();
    const onPost = await w.file({ postId: w.post.id });
    const under = await makeComment(w.member, w.post);
    const onComment = await w.file({ commentId: under.id });
    expectOk(await deletePost(w.member.id, w.post.id));
    expect(await statuses(onPost.id)).toEqual(["PENDING", "PENDING"]);
    expect(await statuses(onComment.id)).toEqual(["PENDING", "PENDING"]);

    const reports = await getPanelReports(w.community.id, w.owner.id);
    expect(reports.find((r) => r.id === onPost.id)!.post!.isDeleted).toBe(true);
    expect(reports.find((r) => r.id === onComment.id)!.comment!.isDeleted).toBe(false);
  });

  it("resolving a report about a comment that is already gone closes the others, without a second removal", async () => {
    const w = await reportedWorld();
    const [first, second] = [await w.file({ commentId: w.comment.id }), await w.file({ commentId: w.comment.id }, { reporterId: w.owner.id })];
    await prisma.comment.update({ where: { id: w.comment.id }, data: { isDeleted: true } });
    expectOk(await resolveReportWithAction(w.postsMod.id, first.id, w.community.id, "none"));
    expect(await statuses(second.id)).toEqual(["RESOLVED", "PENDING"]);
    expect(await modLogActions()).toEqual(["RESOLVE_REPORT"]);
    expect((await prisma.comment.findUniqueOrThrow({ where: { id: w.comment.id } })).removedByMod).toBe(false);
  });

  it("two moderators deciding different reports about one item, or one removing it, never block each other", async () => {
    const w = await reportedWorld();
    for (let i = 0; i < 8; i++) {
      const post = await makePost(w.member, w.community);
      const reports = [await w.file({ postId: post.id }), await w.file({ postId: post.id }, { reporterId: w.owner.id })];
      const results = await Promise.all([
        resolveReportWithAction(w.postsMod.id, reports[0].id, w.community.id, "none"),
        resolveReportWithAction(w.fullMod.id, reports[1].id, w.community.id, "none"),
        removePost(w.owner.id, post.id, w.community.id),
      ]);
      // Whoever comes second hears that it was already handled, never "Something went wrong."
      for (const r of results) if (!r.ok) expect(["CONFLICT", "NOT_FOUND"]).toContain(r.code);
      expect(results.some((r) => r.ok)).toBe(true);
      expect(await prisma.report.count({ where: { postId: post.id, status: "PENDING" } })).toBe(0);
      expect(await prisma.modLog.count({ where: { action: "REMOVE_POST", targetPostId: post.id } })).toBe(1);
      expect(await prisma.notification.count({ where: { type: "MODERATION", userId: w.member.id } })).toBe(i + 1);
    }
  });
});

describe("community settings", () => {
  it("deletes rules with canManageSettings only", async () => {
    const w = await world();
    const rule = await prisma.communityRule.create({ data: { communityId: w.community.id, title: "Be kind" } });

    expectFail(await deleteRule(w.postsMod.id, rule.id, w.community.id), "FORBIDDEN");
    expectOk(await deleteRule(w.settingsMod.id, rule.id, w.community.id));
    expect(await prisma.communityRule.count()).toBe(0);
    expect(await modLogActions()).toEqual(["UPDATE_SETTINGS"]);
  });
});

describe("governance (owner-only actions)", () => {
  const perms = { canManagePosts: true, canRestrictUsers: false, canManageSettings: false };

  it("never lets a community moderator manage the roster, even with every flag", async () => {
    const w = await world();
    expectFail(await assignModerator(w.fullMod.id, "member", w.community.id, perms), "FORBIDDEN");
    expectFail(await removeModerator(w.fullMod.id, w.postsMod.id, w.community.id), "FORBIDDEN");
    expectFail(await updateModeratorPermissions(w.fullMod.id, w.postsMod.id, w.community.id, perms), "FORBIDDEN");
    expectFail(await setCommunityOpen(w.fullMod.id, w.community.id, false), "FORBIDDEN");
    expectFail(await transferOwnership(w.fullMod.id, w.community.id, "member"), "FORBIDDEN");
    expectFail(await deleteCommunity(w.fullMod.id, w.community.id), "FORBIDDEN");
  });

  it("lets the owner assign, update and remove moderators", async () => {
    const w = await world();

    expectFail(await assignModerator(w.owner.id, "outsider", w.community.id, perms), "CONFLICT");
    expectFail(await assignModerator(w.owner.id, "owner", w.community.id, perms), "INVALID");
    const { moderator } = expectOk(await assignModerator(w.owner.id, "@member", w.community.id, perms));
    expect(moderator).toMatchObject({ userId: w.member.id, ...perms });

    expectOk(await updateModeratorPermissions(w.owner.id, w.member.id, w.community.id, ALL_PERMISSIONS));
    expect(
      await prisma.communityModerator.findUniqueOrThrow({
        where: { userId_communityId: { userId: w.member.id, communityId: w.community.id } },
      })
    ).toMatchObject(ALL_PERMISSIONS);

    expectOk(await removeModerator(w.owner.id, w.member.id, w.community.id));
    expectFail(await removeModerator(w.owner.id, w.member.id, w.community.id), "NOT_FOUND");
    expect(await modLogActions()).toEqual(["ASSIGN_MODERATOR", "UPDATE_MODERATOR_PERMISSIONS", "REMOVE_MODERATOR"]);
  });

  it("changes and logs only the permissions it is given (#367)", async () => {
    const w = await world();
    const where = { userId_communityId: { userId: w.member.id, communityId: w.community.id } };
    expectOk(await assignModerator(w.owner.id, "member", w.community.id, ALL_PERMISSIONS));
    // Taken away by someone else, while the owner's page still shows it.
    await prisma.communityModerator.update({ where, data: { canRestrictUsers: false } });

    expectOk(await updateModeratorPermissions(w.owner.id, w.member.id, w.community.id, { canManageSettings: false }));
    expect(await prisma.communityModerator.findUniqueOrThrow({ where })).toMatchObject({
      canManagePosts: true,
      canRestrictUsers: false,
      canManageSettings: false,
    });
    const log = await prisma.modLog.findFirstOrThrow({ where: { action: "UPDATE_MODERATOR_PERMISSIONS" } });
    expect(log.details).toEqual({ permissions: { canManageSettings: false } });

    for (const input of [{}, { canManagePosts: "yes" }, { userId: w.outsider.id }, null]) {
      expectFail(await updateModeratorPermissions(w.owner.id, w.member.id, w.community.id, input), "INVALID");
    }
    expectFail(await assignModerator(w.owner.id, "member", w.community.id, { canManagePosts: true }), "INVALID");
  });

  it("removes a moderator who created events, and keeps the events (#398)", async () => {
    const w = await world();
    const host = await makeUser();
    await makeModerator(host, w.community, { canManagePosts: true });
    const { eventId } = expectOk(
      await createEvent(host.id, {
        communityId: w.community.id,
        communityName: w.community.name,
        title: "Study night",
        description: "Bring snacks",
        startTime: hoursFromNow(24),
        endTime: hoursFromNow(26),
      })
    );
    expectOk(await setRsvp(w.member.id, eventId, true));
    await prisma.event.create({
      data: {
        communityId: w.community.id,
        creatorId: host.id,
        title: "Last week",
        startTime: new Date(hoursFromNow(-26)),
        endTime: new Date(hoursFromNow(-24)),
      },
    });
    const state = async () => ({
      events: await prisma.event.findMany({ include: { participants: true, post: true }, orderBy: { id: "asc" } }),
    });
    const before = await state();

    expectOk(await removeModerator(w.owner.id, host.id, w.community.id));

    expect(await prisma.communityModerator.count({ where: { userId: host.id } })).toBe(0);
    expect(await state()).toEqual(before);
    expect(await modLogActions()).toEqual(["REMOVE_MODERATOR"]);
  });

  describe("saves only the three permissions", () => {
    /** Two communities of the owner's, and everything a team change could touch. */
    async function team() {
      const w = await world();
      const other = await makeCommunity(w.owner, "other");
      const snapshot = async () => ({
        moderators: await prisma.communityModerator.findMany({ orderBy: [{ communityId: "asc" }, { userId: "asc" }] }),
        users: await prisma.user.findMany({ select: { id: true, name: true }, orderBy: { id: "asc" } }),
        communities: await prisma.community.findMany({
          select: { id: true, name: true, description: true },
          orderBy: { id: "asc" },
        }),
        logs: await prisma.modLog.count(),
      });
      return { ...w, other, snapshot };
    }

    const cases = [
      {
        name: "assignModerator, new moderator",
        pick: (w: Awaited<ReturnType<typeof world>>) => w.member,
        run: (ownerId: string, target: { id: string; username: string | null }, communityId: string, input: unknown) =>
          assignModerator(ownerId, target.username!, communityId, input),
      },
      {
        name: "assignModerator, existing moderator",
        pick: (w: Awaited<ReturnType<typeof world>>) => w.restrictMod,
        run: (ownerId: string, target: { id: string; username: string | null }, communityId: string, input: unknown) =>
          assignModerator(ownerId, target.username!, communityId, input),
      },
      {
        name: "updateModeratorPermissions",
        pick: (w: Awaited<ReturnType<typeof world>>) => w.restrictMod,
        run: (ownerId: string, target: { id: string; username: string | null }, communityId: string, input: unknown) =>
          updateModeratorPermissions(ownerId, target.id, communityId, input),
      },
    ];

    const extras = [
      { field: "communityId", extra: (w: Awaited<ReturnType<typeof team>>) => ({ communityId: w.other.id }) },
      { field: "userId", extra: (w: Awaited<ReturnType<typeof team>>) => ({ userId: w.outsider.id }) },
      { field: "user", extra: () => ({ user: { update: { name: "Changed" } } }) },
      { field: "community", extra: () => ({ community: { update: { description: "Changed" } } }) },
    ];

    const combinations = cases.flatMap((c) => extras.map((e) => ({ ...c, ...e })));
    it.each(combinations)("$name: $field is not saved", async ({ pick, run, extra }) => {
      const w = await team();
      const target = pick(w);
      const isTarget = (m: { userId: string; communityId: string }) =>
        m.userId === target.id && m.communityId === w.community.id;

      const before = await w.snapshot();
      const result = expectOk(await run(w.owner.id, target, w.community.id, { ...perms, ...extra(w) }));
      const after = await w.snapshot();

      expect(after.moderators.find(isTarget)).toMatchObject(perms);
      expect(after.moderators.filter((m) => !isTarget(m))).toEqual(before.moderators.filter((m) => !isTarget(m)));
      expect(after.users).toEqual(before.users);
      expect(after.communities).toEqual(before.communities);
      if ("moderator" in result) {
        expect(result.moderator).toEqual({
          userId: target.id,
          user: { id: target.id, username: target.username },
          ...perms,
        });
      }

      const logs = await prisma.modLog.findMany();
      expect(logs).toHaveLength(1);
      expect(logs[0]).toMatchObject({ communityId: w.community.id, targetUserId: target.id });
      expect(logs[0].details).toEqual({ permissions: perms });
    });

    it.each(cases)("$name: missing or non-boolean values are refused", async ({ name, pick, run }) => {
      const w = await team();
      const before = await w.snapshot();
      const missing = { canManagePosts: true, canRestrictUsers: false };

      for (const input of [
        undefined,
        null,
        "all",
        [],
        {},
        // A change may name only some permissions (#367); adding someone needs all three.
        ...(name === "updateModeratorPermissions" ? [] : [missing]),
        { ...perms, canManagePosts: "true" },
        { ...perms, canRestrictUsers: 1 },
        { ...perms, canManageSettings: null },
        { ...perms, canManagePosts: { set: true } },
      ]) {
        expectFail(await run(w.owner.id, pick(w), w.community.id, input), "INVALID");
      }
      expect(await w.snapshot()).toEqual(before);
    });
  });

  it("never removes the owner from the roster", async () => {
    const w = await world();
    expectFail(await removeModerator(w.globalMod.id, w.owner.id, w.community.id), "CONFLICT");
  });

  it("lets the owner close, and the owner or a global mod reopen, the community", async () => {
    const w = await world();

    expectOk(await setCommunityOpen(w.owner.id, w.community.id, false, "maintenance"));
    expectFail(await setCommunityOpen(w.owner.id, w.community.id, false), "CONFLICT");
    expect((await prisma.community.findUniqueOrThrow({ where: { id: w.community.id } })).status).toBe("CLOSED");

    expectOk(await setCommunityOpen(w.globalMod.id, w.community.id, true));
    expect((await prisma.community.findUniqueOrThrow({ where: { id: w.community.id } })).status).toBe("ACTIVE");
  });

  it("transfers ownership to a member; only the current owner may", async () => {
    const w = await world();

    expectFail(await transferOwnership(w.globalMod.id, w.community.id, "member"), "FORBIDDEN");
    expectFail(await transferOwnership(w.owner.id, w.community.id, "outsider"), "CONFLICT");
    expectFail(await transferOwnership(w.owner.id, w.community.id, "owner"), "INVALID");
    expectOk(await transferOwnership(w.owner.id, w.community.id, "member"));

    const community = await prisma.community.findUniqueOrThrow({ where: { id: w.community.id } });
    expect(community.ownerId).toBe(w.member.id);
    expect(
      await prisma.communityModerator.findUniqueOrThrow({
        where: { userId_communityId: { userId: w.member.id, communityId: w.community.id } },
      })
    ).toMatchObject(ALL_PERMISSIONS);

    // The old owner lost owner-only powers and can now leave.
    expectFail(await deleteCommunity(w.owner.id, w.community.id), "FORBIDDEN");
    expectOk(await leaveCommunity(w.owner.id, w.community.id));
  });

  it("lets only the owner delete the community, even after moderation activity", async () => {
    const w = await world();
    const post = await makePost(w.member, w.community);
    const comment = await makeComment(w.member, post);
    await reportComment(w.outsider.id, comment.id, { category: "SPAM" });
    await removePost(w.postsMod.id, post.id, w.community.id);
    await restrictUser(w.owner.id, { targetUsername: "member", communityId: w.community.id, type: "BAN", reason: "Spam" });

    expectFail(await deleteCommunity(w.globalMod.id, w.community.id), "FORBIDDEN");
    expectOk(await deleteCommunity(w.owner.id, w.community.id));

    // Hidden, not erased (#399): see deleted-communities.test.ts.
    expect((await prisma.community.findUniqueOrThrow({ where: { id: w.community.id } })).deletedAt).not.toBeNull();
    expect(await prisma.post.count()).toBe(1);
    expect(await prisma.report.count()).toBe(1);
    expect((await modLogActions()).at(-1)).toBe("DELETE_COMMUNITY");
  });
});
