import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { DELETE as deleteRoute, GET as communityRoute } from "@/app/api/v1/communities/[name]/route";
import { GET as moderationRoute } from "@/app/api/v1/communities/[name]/moderation/route";
import { collectUserData } from "@/lib/data-export/collect";
import { getModerationContext, getModeratorScope } from "@/lib/moderation/permissions";
import { getDeletionPlan } from "@/lib/services/account-deletion";
import { createComment, editComment, setCommentVote } from "@/lib/services/comments";
import {
  createCommunity,
  getCommunityId,
  getCommunityIdByName,
  getCommunityMeta,
  getCommunityOverview,
  getCommunitySummary,
  getUserCommunities,
  joinCommunity,
  leaveCommunity,
  listCommunitiesPage,
  listJoinedCommunities,
  respondToInvite,
  sendInvite,
  setMembership,
} from "@/lib/services/communities";
import { createEvent, notifyEventMembers, setRsvp } from "@/lib/services/events";
import { getComposerFlairs } from "@/lib/services/flairs";
import { canMessage, setWhoCanMessage } from "@/lib/services/messages";
import { getPanelContent } from "@/lib/services/moderated-content";
import {
  deleteCommunity,
  getModeratedCommunity,
  getModerationPanel,
  getPlatformModerationOverview,
  restrictUser,
  reviewReport,
} from "@/lib/services/moderation";
import { countUnreadNotifications, listNotifications } from "@/lib/services/notifications";
import { createPost, deletePost, getPost, getPostLocation, postAccess, setPostVote, updatePost } from "@/lib/services/posts";
import { getPlatformReports, reportComment, reportPost, reviewPlatformReport } from "@/lib/services/reports";
import { getSavedCommentsPage, getSavedPostsPage, setPostSaved } from "@/lib/services/saved";
import { search, searchSuggestions } from "@/lib/services/search";
import { getProfileForApi } from "@/lib/services/users";
import { parseSearchParams } from "@aresocial/shared/validations/search";
import { ctx, errorCode, makeAppUser, request, tokenFor } from "./api-helpers";
import {
  ALL_PERMISSIONS,
  expectFail,
  expectOk,
  hoursFromNow,
  join,
  makeComment,
  makeCommunity,
  makeGlobalModerator,
  makeModerator,
  makePost,
} from "./factories";

/** Deleting a community hides it and erases nothing (#399). */

/** A busy community and one next to it that must not change. `word` is in every searchable text. */
async function setup() {
  const word = `zq${Math.random().toString(36).slice(2, 8)}`;
  const [owner, mod, member, outsider, globalMod] = [
    await makeAppUser(),
    await makeAppUser(),
    await makeAppUser(),
    await makeAppUser(),
    await makeAppUser(),
  ];
  await makeGlobalModerator(globalMod);
  const community = await makeCommunity(owner, `${word}_gone`);
  const other = await makeCommunity(owner, `${word}_stays`);
  await makeModerator(mod, community, ALL_PERMISSIONS);
  await join(member, community);
  const post = await makePost(member, community, `${word} study notes`);
  const otherPost = await makePost(owner, other, `${word} other notes`);
  const comment = await makeComment(owner, post, `I like ${word}`);
  const { eventId } = expectOk(
    await createEvent(owner.id, {
      communityId: community.id,
      communityName: community.name,
      title: "Study night",
      description: "",
      startTime: hoursFromNow(24),
      endTime: hoursFromNow(26),
    })
  );
  return { word, owner, mod, member, outsider, globalMod, community, other, post, otherPost, comment, eventId };
}

const viewerOf = (user: { id: string }) => ({ viewerId: user.id, ip: "10.9.9.9" });
const counts = async () => ({
  posts: await prisma.post.count(),
  comments: await prisma.comment.count(),
  events: await prisma.event.count(),
  reports: await prisma.report.count(),
  members: await prisma.communityMember.count(),
  moderators: await prisma.communityModerator.count(),
  notifications: await prisma.notification.count(),
});

describe("deleting", () => {
  it("keeps every row, and records who deleted it and when", async () => {
    const w = await setup();
    expectOk(await reportPost(w.outsider.id, w.post.id, { category: "SPAM" }));
    const before = await counts();

    expectFail(await deleteCommunity(w.mod.id, w.community.id), "FORBIDDEN");
    expectFail(await deleteCommunity(w.globalMod.id, w.community.id), "FORBIDDEN");
    expectOk(await deleteCommunity(w.owner.id, w.community.id));

    // The one new row tells the community's other moderator.
    expect(await counts()).toEqual({ ...before, notifications: before.notifications + 1 });
    expect(await prisma.community.findUniqueOrThrow({ where: { id: w.community.id } })).toMatchObject({
      deletedAt: expect.any(Date),
      deletedById: w.owner.id,
      status: "ACTIVE",
    });
    expect(await prisma.modLog.findMany({ where: { communityId: w.community.id, action: "DELETE_COMMUNITY" } })).toMatchObject([
      { moderatorId: w.owner.id },
    ]);
  });

  it("logs one entry when it's deleted twice at once", async () => {
    const w = await setup();
    const results = await Promise.all([deleteCommunity(w.owner.id, w.community.id), deleteCommunity(w.owner.id, w.community.id)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await prisma.modLog.count({ where: { action: "DELETE_COMMUNITY" } })).toBe(1);
    expectFail(await deleteCommunity(w.owner.id, w.community.id), "NOT_FOUND");
  });

  it("is refused by the database when it would erase posts, reports or the mod log", async () => {
    const w = await setup();
    await expect(prisma.community.delete({ where: { id: w.community.id } })).rejects.toThrow();

    // Each of the three is enough by itself.
    const [withLog, withReport] = [await makeCommunity(w.owner), await makeCommunity(w.owner)];
    await prisma.modLog.create({ data: { communityId: withLog.id, moderatorId: w.owner.id, action: "CLOSE_COMMUNITY" } });
    await prisma.report.create({ data: { communityId: withReport.id, reporterId: w.member.id, category: "SPAM" } });
    await expect(prisma.community.delete({ where: { id: withLog.id } })).rejects.toThrow();
    await expect(prisma.community.delete({ where: { id: withReport.id } })).rejects.toThrow();
  });

  it("keeps the name taken", async () => {
    const w = await setup();
    expectOk(await deleteCommunity(w.owner.id, w.community.id));
    expectFail(await createCommunity(w.member.id, { name: w.community.name, description: "Mine now", isNsfw: false }), "CONFLICT");
  });
});

describe("what people see afterwards", () => {
  it("hides the community from every list and lookup", async () => {
    const w = await setup();
    const names = async () => ({
      directory: expectOk(await listCommunitiesPage(w.member.id)).items.map((c) => c.name),
      joined: (await listJoinedCommunities(w.member.id)).map((c) => c.name),
      picker: (await getUserCommunities(w.member.id, undefined, { postable: true })).map((c) => c.name),
      profile: expectOk(await getProfileForApi(w.mod.username!, w.member.id)),
    });
    const before = await names();
    expect(before.directory).toContain(w.community.name);
    expect(before.joined).toEqual([w.community.name]);
    expect(before.picker).toEqual([w.community.name]);
    expect(JSON.stringify(before.profile)).toContain(w.community.name);

    expectOk(await deleteCommunity(w.owner.id, w.community.id));

    const after = await names();
    expect(after.directory).toEqual([w.other.name]);
    expect(after.joined).toEqual([]);
    expect(after.picker).toEqual([]);
    expect(JSON.stringify(after.profile)).not.toContain(w.community.name);
    const { name } = w.community;
    for (const viewer of [w.owner, w.mod, w.member, w.globalMod]) {
      expect(await getCommunityOverview(name, viewer.id)).toBeNull();
      expect(await getCommunitySummary(name, viewer.id)).toBeNull();
    }
    expect([await getCommunityId(name), await getCommunityIdByName(name), await getCommunityMeta(name)]).toEqual([null, null, null]);
  });

  it("hides its posts and comments, and leaves other communities alone", async () => {
    const w = await setup();
    expectOk(await setPostSaved(w.outsider.id, w.post.id, true));
    await prisma.savedComment.create({ data: { userId: w.outsider.id, commentId: w.comment.id } });
    const saved = async () => [
      expectOk(await getSavedPostsPage(w.outsider.id)).items.length,
      expectOk(await getSavedCommentsPage(w.outsider.id)).items.length,
    ];
    expect(await saved()).toEqual([1, 1]);

    expectOk(await deleteCommunity(w.owner.id, w.community.id));

    expect(await saved()).toEqual([0, 0]);
    for (const viewerId of [null, w.member.id, w.owner.id, w.globalMod.id]) {
      expect(await getPost(w.post.id, viewerId)).toBeNull();
      expect(await postAccess(w.post.id, viewerId)).toBe("missing");
    }
    expect(await getPostLocation(w.post.id)).toBeNull();
    expect(await getPost(w.otherPost.id, w.member.id)).not.toBeNull();
    expect(expectOk(await getProfileForApi(w.member.username!, w.outsider.id)).stats).toMatchObject({ posts: 0 });
  });

  it("leaves search and suggestions", async () => {
    const w = await setup();
    const find = async () => expectOk(await search(parseSearchParams({ q: w.word }), viewerOf(w.outsider)));
    expect((await find()).counts).toMatchObject({ posts: 2, comments: 1, communities: 2 });

    expectOk(await deleteCommunity(w.owner.id, w.community.id));

    const results = await find();
    expect(results.counts).toMatchObject({ posts: 1, comments: 0, communities: 1 });
    expect(results.items.map((i) => i.id)).toEqual([w.otherPost.id]);
    const suggested = expectOk(await searchSuggestions(parseSearchParams({ q: w.word }), viewerOf(w.outsider)));
    expect(suggested.communities.map((c) => c.name)).toEqual([w.other.name]);
    expect(suggested.posts.map((p) => p.id)).toEqual([w.otherPost.id]);
  });

  it("hides its notifications and invites, and stops event notifications", async () => {
    const w = await setup();
    expectOk(await sendInvite(w.member.id, { communityId: w.community.id, communityName: w.community.name, inviteeUsername: w.outsider.username }));
    expect(await countUnreadNotifications(w.member.id)).toBeGreaterThan(0);
    expect(await countUnreadNotifications(w.outsider.id)).toBe(1);

    expectOk(await deleteCommunity(w.owner.id, w.community.id));

    expect(await listNotifications(w.member.id)).toEqual([]);
    expect(await countUnreadNotifications(w.member.id)).toBe(0);
    expect(await countUnreadNotifications(w.outsider.id)).toBe(0);
    await prisma.notification.deleteMany();
    expect(await notifyEventMembers(w.eventId)).toEqual({ notified: 0 });
  });

  it("no longer counts for who may message whom", async () => {
    const w = await setup();
    const allowed = async () => {
      const answers = [];
      for (const whoCanMessage of ["COMMUNITIES", "STAFF_AND_MODERATORS"]) {
        expectOk(await setWhoCanMessage(w.member.id, { whoCanMessage }));
        answers.push((await canMessage(w.mod.id, w.member.id)).allowed);
      }
      return answers;
    };
    expect(await allowed()).toEqual([true, true]);
    expectOk(await deleteCommunity(w.owner.id, w.community.id));
    expect(await allowed()).toEqual([false, false]);
  });
});

describe("what people can do afterwards", () => {
  it("refuses everything new with NOT_FOUND", async () => {
    const w = await setup();
    expectOk(await sendInvite(w.member.id, { communityId: w.community.id, communityName: w.community.name, inviteeUsername: w.outsider.username }));
    const invite = await prisma.communityInvite.findFirstOrThrow({ where: { inviteeId: w.outsider.id } });
    expectOk(await deleteCommunity(w.owner.id, w.community.id));

    const { id: communityId, name: communityName } = w.community;
    const event = { communityId, communityName, title: "Late", description: "", startTime: hoursFromNow(1), endTime: hoursFromNow(2) };
    const attempts = {
      createPost: await createPost(w.member.id, { title: "Late", body: "", communityId }),
      updatePost: await updatePost(w.member.id, w.post.id, { title: "Edited", body: "" }),
      createComment: await createComment(w.member.id, { postId: w.post.id, body: "Late" }),
      reply: await createComment(w.member.id, { postId: w.post.id, body: "Late", parentCommentId: w.comment.id }),
      editComment: await editComment(w.owner.id, w.comment.id, { body: "Edited" }),
      setPostVote: await setPostVote(w.outsider.id, w.post.id, 1),
      setCommentVote: await setCommentVote(w.outsider.id, w.comment.id, 1),
      setPostSaved: await setPostSaved(w.outsider.id, w.post.id, true),
      joinCommunity: await joinCommunity(w.outsider.id, communityId),
      setMembership: await setMembership(w.outsider.id, communityId, true),
      leaveCommunity: await leaveCommunity(w.member.id, communityId),
      sendInvite: await sendInvite(w.member.id, { communityId, communityName, inviteeUsername: w.globalMod.username }),
      respondToInvite: await respondToInvite(w.outsider.id, invite.id, true),
      setRsvp: await setRsvp(w.member.id, w.eventId, true),
      createEvent: await createEvent(w.mod.id, event),
      reportPost: await reportPost(w.outsider.id, w.post.id, { category: "SPAM" }),
      reportComment: await reportComment(w.outsider.id, w.comment.id, { category: "SPAM" }),
    };
    const codes = Object.fromEntries(Object.entries(attempts).map(([k, r]) => [k, r.ok ? "ok" : r.code]));
    expect(codes).toEqual(Object.fromEntries(Object.keys(attempts).map((k) => [k, "NOT_FOUND"])));
    expect(await getComposerFlairs(communityId)).toEqual({ flairs: [], required: false });
  });

  it("still lets people delete their own post, and keeps it in their data export", async () => {
    const w = await setup();
    expectOk(await deleteCommunity(w.owner.id, w.community.id));
    expect(JSON.stringify(await collectUserData(w.member.id))).toContain(w.post.title);
    expectOk(await deletePost(w.member.id, w.post.id));
  });

  it("isn't handed over when the owner deletes their account", async () => {
    const w = await setup();
    expectOk(await deleteCommunity(w.owner.id, w.community.id));
    expect(expectOk(await getDeletionPlan(w.owner.id)).communities.map((c) => c.name)).toEqual([w.other.name]);
  });

  it("answers NOT_FOUND in the API, to the owner too", async () => {
    const w = await setup();
    const token = await tokenFor(w.owner);
    const url = `/api/v1/communities/${w.community.name}`;
    const params = ctx({ name: w.community.name });
    const remove = () =>
      deleteRoute(
        request(url, { token }, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirmName: w.community.name }) }),
        params
      );
    expect((await remove()).status).toBe(200);
    expect(await errorCode(await remove(), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await communityRoute(request(url, { token }), params), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await moderationRoute(request(`${url}/moderation`, { token }), params), 404)).toBe("NOT_FOUND");
    const asGlobal = await tokenFor(w.globalMod);
    expect((await moderationRoute(request(`${url}/moderation`, { token: asGlobal }), params)).status).toBe(200);
  });
});

describe("moderation afterwards", () => {
  it("is left to the global moderators", async () => {
    const w = await setup();
    expectOk(await deleteCommunity(w.owner.id, w.community.id));

    for (const user of [w.owner, w.mod]) {
      expect(await getModeratedCommunity(w.community.name, user.id)).toBeNull();
      expect(await getModerationContext(user.id, w.community.id)).toMatchObject({
        hasAnyAccess: false,
        canGovernCommunity: false,
        canManagePosts: false,
        canRestrictUsers: false,
        canManageSettings: false,
      });
      expectFail(
        await restrictUser(user.id, { targetUsername: w.member.username!, communityId: w.community.id, type: "MUTE" }),
        "FORBIDDEN"
      );
    }
    expect((await getModeratorScope(w.mod.id)).assignedCommunityIds).toEqual([]);

    expect(await getModeratedCommunity(w.community.name, w.globalMod.id)).toMatchObject({ isDeleted: true });
    expect((await getModerationContext(w.globalMod.id, w.community.id)).hasAnyAccess).toBe(true);
    const viewer = await getModerationContext(w.globalMod.id, w.community.id);
    const panel = await getModerationPanel(w.community.id, viewer);
    expect((await getPanelContent(w.community.id, viewer)).posts.map((p) => p.id)).toContain(w.post.id);
    expect(panel.modLogs.map((l) => l.action)).toContain("DELETE_COMMUNITY");
    expect((await getPlatformModerationOverview(w.globalMod.id)).map((c) => c.name)).toEqual([w.other.name]);
  });

  it("keeps a site-wide report open, readable and decidable", async () => {
    const w = await setup();
    expectOk(await reportPost(w.outsider.id, w.post.id, { category: "SPAM" }));
    const queue = async () => expectOk(await getPlatformReports(w.globalMod.id)).items;
    expect(await queue()).toMatchObject([{ communityDeleted: false, post: { body: null } }]);

    expectOk(await deleteCommunity(w.owner.id, w.community.id));

    const [report] = await queue();
    expect(report).toMatchObject({
      platformStatus: "PENDING",
      communityDeleted: true,
      community: { name: w.community.name },
      post: { title: w.post.title, body: "Body" },
    });
    expectOk(await reviewPlatformReport(w.globalMod.id, report.id, "remove", "Breaks the rules"));
    expect(await prisma.post.findUniqueOrThrow({ where: { id: w.post.id } })).toMatchObject({ isDeleted: true });
    expect(await prisma.report.findUniqueOrThrow({ where: { id: report.id } })).toMatchObject({ platformStatus: "RESOLVED" });
  });

  it("keeps the community's own reports, but the old moderators aren't alerted and can't decide them", async () => {
    const w = await setup();
    const rule = await prisma.communityRule.create({ data: { communityId: w.community.id, title: "Be kind" } });
    expectOk(await reportPost(w.outsider.id, w.post.id, { category: "COMMUNITY_RULE", ruleId: rule.id }));
    const report = await prisma.report.findFirstOrThrow();
    const alerts = async () => (await listNotifications(w.mod.id)).filter((n) => n.type === "REPORTS");
    expect(await alerts()).toHaveLength(1);

    expectOk(await deleteCommunity(w.owner.id, w.community.id));

    expect(await alerts()).toEqual([]);
    expectFail(await reviewReport(w.mod.id, report.id, w.community.id, "dismiss"), "FORBIDDEN");
    expect(await prisma.report.findUniqueOrThrow({ where: { id: report.id } })).toMatchObject({ status: "PENDING" });
  });
});
