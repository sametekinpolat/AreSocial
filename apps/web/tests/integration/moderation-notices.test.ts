import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MOD_REASON_MAX } from "@aresocial/shared/moderation";
import type { NotificationsResponse } from "@aresocial/shared/api";
import { prisma } from "@/lib/prisma";
import { GET as listRoute } from "@/app/api/v1/me/notifications/route";
import { POST as registerRoute } from "@/app/api/v1/me/push-token/route";
import { blockUser } from "@/lib/services/blocks";
import { sendMessage } from "@/lib/services/messages";
import { removeComment, removePost, resolveReportWithAction, restrictUser, revokeRestriction } from "@/lib/services/moderation";
import { countUnreadNotifications, listNotifications } from "@/lib/services/notifications";
import { sendPendingPushes, type ExpoMessage, type ExpoTicket } from "@/lib/services/push";
import { reportComment, reportMessage, reportPost, reviewPlatformReport } from "@/lib/services/reports";
import { ctx, json, makeAppUser, postJson, request, signInAs } from "./api-helpers";
import { ALL_PERMISSIONS, expectFail, expectOk, join, makeComment, makeCommunity, makeGlobalModerator, makeModerator, makePost } from "./factories";

/** People are told about moderation decisions about them (#537). */

const DAY = 86_400_000;

async function world() {
  const [owner, mod, globalMod, member, reporter] = [await makeAppUser(), await makeAppUser(), await makeAppUser(), await makeAppUser(), await makeAppUser()];
  await makeGlobalModerator(globalMod);
  const community = await makeCommunity(owner);
  await makeModerator(mod, community, ALL_PERMISSIONS);
  await join(member, community);
  await join(reporter, community);
  const post = await makePost(member, community, "Selling notes");
  const comment = await makeComment(member, await makePost(owner, community), "My rude comment");
  await prisma.notification.deleteMany();
  return { owner, mod, globalMod, member, reporter, community, post, comment };
}
type World = Awaited<ReturnType<typeof world>>;

const notices = async (user: { id: string }) => (await listNotifications(user.id)).filter((n) => n.type === "MODERATION");
const only = async (user: { id: string }) => {
  const all = await notices(user);
  expect(all).toHaveLength(1);
  return all[0];
};
const restrict = (w: World, type: "MUTE" | "BAN", extra: { reason?: string; days?: number } = {}, by = w.mod) =>
  restrictUser(by.id, { targetUsername: w.member.username!, communityId: w.community.id, type, reason: "Threats", ...extra });
const nothing = { removed: null, restriction: null, lifted: null, byTeam: false };

async function reportOn(w: World, what: "post" | "comment", category: "HATE" | "SPAM" = "HATE") {
  expectOk(what === "post" ? await reportPost(w.reporter.id, w.post.id, { category }) : await reportComment(w.reporter.id, w.comment.id, { category }));
  return prisma.report.findFirstOrThrow({ where: what === "post" ? { postId: w.post.id } : { commentId: w.comment.id } });
}

describe("one notice for each decision", () => {
  it("a removed post: its title, the reason, and a link to the community instead of the post", async () => {
    const w = await world();
    expectOk(await removePost(w.mod.id, w.post.id, w.community.id, "  Rule 2 "));
    expect(await only(w.member)).toMatchObject({
      moderation: { ...nothing, removed: "post" },
      note: "Rule 2",
      postTitle: "Selling notes",
      postId: null,
      communityName: w.community.name,
      href: `/communities/${w.community.name}`,
      isRead: false,
    });
    expect(await countUnreadNotifications(w.member.id)).toBe(1);
  });

  it("a removed comment: its text, even when the post's author and theirs blocked each other", async () => {
    const w = await world();
    expectOk(await blockUser(w.owner.id, { userId: w.member.id }));
    expectOk(await removeComment(w.mod.id, w.comment.id, w.community.id));
    expect(await only(w.member)).toMatchObject({ moderation: { ...nothing, removed: "comment" }, note: null, excerpt: "My rude comment", commentId: null });
  });

  it("mutes with their end, bans, and lifting either", async () => {
    const w = await world();
    expectOk(await restrict(w, "MUTE", { days: 1 }));
    const until = (await prisma.communityRestriction.findFirstOrThrow()).expiresAt!.toISOString();
    expect(await only(w.member)).toMatchObject({ moderation: { ...nothing, restriction: { type: "MUTE", until } }, note: "Threats" });

    for (const type of ["MUTE", "BAN"] as const) {
      if (type === "BAN") {
        await prisma.notification.deleteMany();
        expectOk(await restrict(w, "BAN"));
        expect((await only(w.member)).moderation).toEqual({ ...nothing, restriction: { type: "BAN", until: null } });
      }
      const row = await prisma.communityRestriction.findFirstOrThrow({ where: { type } });
      await prisma.notification.deleteMany();
      expectOk(await revokeRestriction(w.mod.id, row.id, w.community.id));
      expect(await only(w.member)).toMatchObject({ moderation: { ...nothing, lifted: type }, note: null });
    }
  });

  it("removing and restricting through a report, in one notice", async () => {
    const w = await world();
    const report = await reportOn(w, "comment");
    expectOk(await resolveReportWithAction(w.mod.id, report.id, w.community.id, "mute_7d", "Rude"));
    const notice = await only(w.member);
    expect(notice).toMatchObject({ moderation: { removed: "comment", restriction: { type: "MUTE" } }, note: "Rude", excerpt: "My rude comment" });
    expect(Math.round((Date.parse(notice.moderation!.restriction!.until!) - Date.now()) / DAY)).toBe(7);
  });

  it("the site-wide queue: posts, comments and messages, as the AreSocial team", async () => {
    const w = await world();
    for (const what of ["post", "comment"] as const) {
      const report = await reportOn(w, what);
      await prisma.notification.deleteMany();
      expectFail(await reviewPlatformReport(w.globalMod.id, report.id, "remove"), "INVALID");
      expectOk(await reviewPlatformReport(w.globalMod.id, report.id, "remove", "Hate"));
      expect(await only(w.member)).toMatchObject({ moderation: { ...nothing, removed: what, byTeam: true }, note: "Hate" });
    }
    const { message } = expectOk(await sendMessage(w.member.id, w.reporter.id, "A nasty message"));
    expectOk(await reportMessage(w.reporter.id, message.id, { category: "HATE" }));
    const report = await prisma.report.findFirstOrThrow({ where: { messageId: message.id } });
    await prisma.notification.deleteMany();
    expectOk(await reviewPlatformReport(w.globalMod.id, report.id, "remove", "Hate"));
    const notice = await only(w.member);
    expect(notice).toMatchObject({ moderation: { ...nothing, removed: "message", byTeam: true }, communityName: null, href: null });
    expect(JSON.stringify(notice)).not.toContain("nasty");
  });

  it("says the AreSocial team decided only when the global moderator isn't on the community's team", async () => {
    const w = await world();
    expectOk(await removePost(w.globalMod.id, w.post.id, w.community.id));
    expect((await only(w.member)).moderation!.byTeam).toBe(true);
    await makeModerator(w.globalMod, w.community, ALL_PERMISSIONS);
    await prisma.notification.deleteMany();
    expectOk(await removeComment(w.globalMod.id, w.comment.id, w.community.id));
    expect((await only(w.member)).moderation!.byTeam).toBe(false);
  });
});

describe("no notice", () => {
  it("for the moderator's own content", async () => {
    const w = await world();
    const own = await makePost(w.mod, w.community);
    expectOk(await removePost(w.mod.id, own.id, w.community.id));
    expect(await notices(w.mod)).toEqual([]);
  });

  it("for a second removal, also when two moderators act at once", async () => {
    const w = await world();
    const both = await Promise.all([w.mod, w.owner].map((m) => removePost(m.id, w.post.id, w.community.id)));
    expect(both.filter((r) => r.ok)).toHaveLength(1);
    const comments = await Promise.all([w.mod, w.owner].map((m) => removeComment(m.id, w.comment.id, w.community.id)));
    expect(comments.filter((r) => r.ok)).toHaveLength(1);
    expect(await notices(w.member)).toHaveLength(2);
    expect(await prisma.modLog.count({ where: { action: { in: ["REMOVE_POST", "REMOVE_COMMENT"] } } })).toBe(2);
  });

  it.each(["MUTE", "BAN"] as const)("for a second %s at the same time", async (type) => {
    const w = await world();
    const both = await Promise.all([w.mod, w.owner].map((m) => restrict(w, type, {}, m)));
    expect(both.filter((r) => r.ok)).toHaveLength(1);
    expect(await prisma.communityRestriction.count()).toBe(1);
    await only(w.member);
  });

  it("for a second decision on a report at the same time", async () => {
    const w = await world();
    const report = await reportOn(w, "comment");
    const both = await Promise.all([w.mod, w.owner].map((m) => resolveReportWithAction(m.id, report.id, w.community.id, "mute_1d")));
    expect(both.filter((r) => r.ok)).toHaveLength(1);
    await only(w.member);
  });

  it("for a comment its author had already deleted, which stays deleted by them", async () => {
    const w = await world();
    const report = await reportOn(w, "comment");
    await prisma.comment.update({ where: { id: w.comment.id }, data: { isDeleted: true } });
    expectOk(await resolveReportWithAction(w.mod.id, report.id, w.community.id, "none", "Rude"));
    expect(await notices(w.member)).toEqual([]);
    expect((await prisma.comment.findUniqueOrThrow({ where: { id: w.comment.id } })).removedByMod).toBe(false);
  });

  it("for a message its sender had already deleted", async () => {
    const w = await world();
    const { message } = expectOk(await sendMessage(w.member.id, w.reporter.id, "Oops"));
    expectOk(await reportMessage(w.reporter.id, message.id, { category: "HATE" }));
    await prisma.message.update({ where: { id: message.id }, data: { deletedAt: new Date() } });
    const report = await prisma.report.findFirstOrThrow({ where: { messageId: message.id } });
    expectOk(await reviewPlatformReport(w.globalMod.id, report.id, "remove", "Hate"));
    expect(await notices(w.member)).toEqual([]);
  });

  it("for lifting a mute that had already ended", async () => {
    const w = await world();
    const row = await prisma.communityRestriction.create({
      data: { communityId: w.community.id, userId: w.member.id, moderatorId: w.mod.id, type: "MUTE", expiresAt: new Date(Date.now() - 1000) },
    });
    expectOk(await revokeRestriction(w.mod.id, row.id, w.community.id));
    expect(await notices(w.member)).toEqual([]);
  });

  it("when nothing was done to them: a dismissed or simply resolved site-wide report", async () => {
    const w = await world();
    expectOk(await reviewPlatformReport(w.globalMod.id, (await reportOn(w, "post")).id, "resolve"));
    expectOk(await reviewPlatformReport(w.globalMod.id, (await reportOn(w, "comment")).id, "dismiss"));
    expect(await notices(w.member)).toEqual([]);
  });
});

describe("reasons", () => {
  it("are required for bans, and nothing changes without one", async () => {
    const w = await world();
    const report = await reportOn(w, "comment");
    for (const reason of [undefined, "   "]) {
      expectFail(await restrict(w, "BAN", { reason }), "INVALID");
      expectFail(await resolveReportWithAction(w.mod.id, report.id, w.community.id, "ban", reason), "INVALID");
    }
    expect(await prisma.communityRestriction.count()).toBe(0);
    expect((await prisma.report.findUniqueOrThrow({ where: { id: report.id } })).status).toBe("PENDING");
    expect(await notices(w.member)).toEqual([]);
  });

  it("have one limit on every path", async () => {
    const w = await world();
    const long = "x".repeat(MOD_REASON_MAX + 1);
    const report = await reportOn(w, "comment");
    expectFail(await removePost(w.mod.id, w.post.id, w.community.id, long), "INVALID");
    expectFail(await removeComment(w.mod.id, w.comment.id, w.community.id, long), "INVALID");
    expectFail(await restrict(w, "MUTE", { reason: long }), "INVALID");
    expectFail(await resolveReportWithAction(w.mod.id, report.id, w.community.id, "none", long), "INVALID");
    expectFail(await reviewPlatformReport(w.globalMod.id, report.id, "remove", long), "INVALID");
  });
});

describe("what leaves the server", () => {
  beforeEach(() => vi.stubEnv("PUSH_NOTIFICATIONS", "expo"));
  afterEach(() => vi.unstubAllEnvs());

  it("never names the moderator, the reporter or the report, and the push says nothing private", async () => {
    const w = await world();
    const { accessToken: token } = await signInAs(w.member);
    await json(await registerRoute(postJson("/api/v1/me/push-token", { token: "ExponentPushToken[abc]" }, { token }), ctx()), 200);
    await prisma.pushToken.updateMany({ data: { lastPushedAt: new Date(Date.now() - 60_000) } });
    const report = await reportOn(w, "post");
    expectOk(await resolveReportWithAction(w.mod.id, report.id, w.community.id, "none", "Rule 2"));

    const { items } = await json<NotificationsResponse>(await listRoute(request("/api/v1/me/notifications", { token }), ctx()), 200);
    const notice = items.find((n) => n.type === "MODERATION")!;
    expect(notice).toMatchObject({ actorHandle: null, actorUsername: null, reportCategory: null, summary: "A moderator made a decision about you or your content." });
    for (const secret of [w.mod.username!, w.mod.id, w.reporter.username!, w.reporter.id, report.id]) expect(JSON.stringify(items)).not.toContain(secret);

    const sent: ExpoMessage[] = [];
    await sendPendingPushes(new Date(), async (messages): Promise<ExpoTicket[]> => {
      sent.push(...messages);
      return messages.map((_, i) => ({ status: "ok", id: `t${i}` }));
    });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      title: "Moderation decision",
      body: "A moderator made a decision about you or your content.",
      data: { url: "/notifications" },
    });
  });

  it("is in the person's list only", async () => {
    const w = await world();
    expectOk(await restrict(w, "BAN"));
    for (const other of [w.owner, w.mod, w.globalMod, w.reporter]) expect(await notices(other)).toEqual([]);
  });
});
