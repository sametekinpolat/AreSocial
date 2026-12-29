import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { GET as panelRoute } from "@/app/api/v1/communities/[name]/moderation/route";
import { POST as reportRoute } from "@/app/api/v1/communities/[name]/moderation/reports/[id]/route";
import { POST as removePostRoute } from "@/app/api/v1/communities/[name]/moderation/posts/[id]/remove/route";
import { PUT as pinRoute } from "@/app/api/v1/communities/[name]/moderation/posts/[id]/pin/route";
import { PUT as linkPreviewRoute } from "@/app/api/v1/communities/[name]/moderation/posts/[id]/link-preview/route";
import { DELETE as linkPreviewImageRoute } from "@/app/api/v1/communities/[name]/moderation/posts/[id]/link-preview/image/route";
import { GET as photosRoute } from "@/app/api/v1/communities/[name]/moderation/posts/[id]/photos/route";
import { POST as removeCommentRoute } from "@/app/api/v1/communities/[name]/moderation/comments/[id]/remove/route";
import { POST as restrictRoute } from "@/app/api/v1/communities/[name]/moderation/restrictions/route";
import { DELETE as liftRoute } from "@/app/api/v1/communities/[name]/moderation/restrictions/[id]/route";
import type { HiddenPhotosResponse, MessageResponse, ModerationPanelResponse } from "@aresocial/shared/api";
import { join, makeComment, makeCommunity, makeGlobalModerator, makeModerator, makePost } from "./factories";
import { ctx, errorCode, json, makeAppUser, postJson, putJson, request, tokenFor } from "./api-helpers";

/**
 * Community moderation in the app (#270): the panel and the daily actions
 * under `/api/v1/communities/{name}/moderation`. Each one runs the web's
 * service, so the permission checks and mod-log entries are the same.
 */

async function setup() {
  const owner = await makeAppUser();
  const author = await makeAppUser();
  const reporter = await makeAppUser();
  const member = await makeAppUser();
  const community = await makeCommunity(owner);
  await Promise.all([join(author, community), join(reporter, community), join(member, community)]);
  const post = await makePost(author, community);
  const comment = await makeComment(author, post);
  return { owner, author, reporter, member, community, post, comment, ownerToken: await tokenFor(owner) };
}

const base = (name: string) => `/api/v1/communities/${name}/moderation`;
const panel = (name: string, token?: string) => panelRoute(request(base(name), { token }), ctx({ name }));
const decide = (name: string, id: string, body: unknown, token?: string) =>
  reportRoute(postJson(`${base(name)}/reports/${id}`, body, { token }), ctx({ name, id }));
const removePost = (name: string, id: string, body: unknown, token?: string) =>
  removePostRoute(postJson(`${base(name)}/posts/${id}/remove`, body, { token }), ctx({ name, id }));
const pin = (name: string, id: string, pinned: unknown, token?: string) =>
  pinRoute(putJson(`${base(name)}/posts/${id}/pin`, { pinned }, { token }), ctx({ name, id }));
const hidePreview = (name: string, id: string, hidden: unknown, token?: string) =>
  linkPreviewRoute(putJson(`${base(name)}/posts/${id}/link-preview`, { hidden }, { token }), ctx({ name, id }));
const removePreviewImage = (name: string, id: string, token?: string) =>
  linkPreviewImageRoute(request(`${base(name)}/posts/${id}/link-preview/image`, { token }, { method: "DELETE" }), ctx({ name, id }));
const photos = (name: string, id: string, token?: string) =>
  photosRoute(request(`${base(name)}/posts/${id}/photos`, { token }), ctx({ name, id }));
const removeComment = (name: string, id: string, body: unknown, token?: string) =>
  removeCommentRoute(postJson(`${base(name)}/comments/${id}/remove`, body, { token }), ctx({ name, id }));
const restrict = (name: string, body: unknown, token?: string) =>
  restrictRoute(postJson(`${base(name)}/restrictions`, body, { token }), ctx({ name }));
const lift = (name: string, id: string, token?: string) =>
  liftRoute(request(`${base(name)}/restrictions/${id}`, { token }, { method: "DELETE" }), ctx({ name, id }));

const fileReport = (reporterId: string, community: { id: string }, target: { postId?: string; commentId?: string }, reportedUserId: string) =>
  prisma.report.create({
    data: { reporterId, communityId: community.id, reportedUserId, category: "HARASSMENT", categoryDetail: "ME", ...target },
  });

describe("GET /api/v1/communities/{name}/moderation", () => {
  it("gives the owner the whole panel with their permissions", async () => {
    const { community, post, comment, author, reporter, ownerToken } = await setup();
    const report = await fileReport(reporter.id, community, { postId: post.id }, author.id);

    const data = await json<ModerationPanelResponse>(await panel(community.name, ownerToken), 200);
    expect(data.community).toMatchObject({ id: community.id, name: community.name, isClosed: false });
    expect(data.permissions).toMatchObject({ isCommunityOwner: true, canManagePosts: true, canRestrictUsers: true, canGovernCommunity: true });
    expect(data.pendingReports).toBe(1);
    expect(data.reports).toEqual([
      expect.objectContaining({ id: report.id, status: "PENDING", aboutYou: false, reporter: { id: reporter.id, username: reporter.username } }),
    ]);
    expect(data.posts.map((p) => p.id)).toContain(post.id);
    expect(data.comments.map((c) => c.id)).toEqual([comment.id]);
    expect(typeof data.reports[0]!.createdAt).toBe("string");
  });

  it("leaves out the lists a moderator can't act on", async () => {
    const { community, member } = await setup();
    await prisma.communityMember.delete({ where: { userId_communityId: { userId: member.id, communityId: community.id } } });
    await makeModerator(member, community);
    const data = await json<ModerationPanelResponse>(await panel(community.name, await tokenFor(member)), 200);
    expect(data.permissions).toMatchObject({ isCommunityModerator: true, canManagePosts: false, canRestrictUsers: false });
    expect(data.posts).toEqual([]);
    expect(data.comments).toEqual([]);
    expect(data.restrictions).toEqual([]);
  });

  it.each([
    ["canManagePosts", { posts: 1, comments: 1, restrictions: 0 }],
    ["canRestrictUsers", { posts: 0, comments: 0, restrictions: 1 }],
    ["canManageSettings", { posts: 0, comments: 0, restrictions: 0 }],
  ] as const)("gives a moderator with only %s the lists it covers (#470)", async (permission, sizes) => {
    const { community, author, ownerToken } = await setup();
    await json(await restrict(community.name, { username: author.username, type: "MUTE", reason: "Spam" }, ownerToken), 201);
    const moderator = await makeAppUser();
    await makeModerator(moderator, community, { [permission]: true });

    const data = await json<ModerationPanelResponse>(await panel(community.name, await tokenFor(moderator)), 200);
    expect({ posts: data.posts.length, comments: data.comments.length, restrictions: data.restrictions.length }).toEqual(sizes);
    expect(data.modLog).toHaveLength(1);
  });

  it("hides who reported a moderator from that moderator", async () => {
    const { community, reporter, member } = await setup();
    await prisma.communityMember.delete({ where: { userId_communityId: { userId: member.id, communityId: community.id } } });
    await makeModerator(member, community);
    await fileReport(reporter.id, community, {}, member.id);
    const data = await json<ModerationPanelResponse>(await panel(community.name, await tokenFor(member)), 200);
    expect(data.reports[0]).toMatchObject({ aboutYou: true, reporter: null });
  });

  it("lets global moderators in, and refuses members, guests and unknown communities", async () => {
    const { community, member } = await setup();
    const global = await makeAppUser();
    await makeGlobalModerator(global);
    const data = await json<ModerationPanelResponse>(await panel(community.name, await tokenFor(global)), 200);
    expect(data.permissions.isGlobalModerator).toBe(true);

    expect(await errorCode(await panel(community.name, await tokenFor(member)), 403)).toBe("FORBIDDEN");
    expect(await errorCode(await panel(community.name), 401)).toBe("UNAUTHORIZED");
    expect(await errorCode(await panel("no_such_place", await tokenFor(global)), 404)).toBe("NOT_FOUND");
  });
});

describe("removing reported content (#456)", () => {
  it("closes its reports, says how many, and drops pendingReports", async () => {
    const { community, post, comment, author, reporter, member, ownerToken } = await setup();
    await fileReport(reporter.id, community, { postId: post.id }, author.id);
    await fileReport(member.id, community, { postId: post.id }, author.id);
    await fileReport(reporter.id, community, { commentId: comment.id }, author.id);
    const load = async () => json<ModerationPanelResponse>(await panel(community.name, ownerToken), 200);
    const before = await load();
    expect(before.pendingReports).toBe(3);
    expect(before.reports.map((r) => (r.post ?? r.comment)!.isDeleted)).toEqual([false, false, false]);

    expect(await json<MessageResponse>(await removePost(community.name, post.id, {}, ownerToken), 200)).toEqual({ message: "Post removed. 2 reports closed." });
    expect((await load()).pendingReports).toBe(1);
    expect(await json<MessageResponse>(await removeComment(community.name, comment.id, {}, ownerToken), 200)).toEqual({ message: "Comment removed. 1 report closed." });
    const after = await load();
    expect(after.pendingReports).toBe(0);
    expect(after.reports.map((r) => (r.post ?? r.comment)!.isDeleted)).toEqual([true, true, true]);
  });
});

describe("POST …/moderation/reports/{id}", () => {
  it("dismisses a report once", async () => {
    const { community, post, author, reporter, ownerToken } = await setup();
    const report = await fileReport(reporter.id, community, { postId: post.id }, author.id);
    expect(await json<MessageResponse>(await decide(community.name, report.id, { decision: "dismiss" }, ownerToken), 200)).toMatchObject({
      message: expect.any(String),
    });
    expect((await prisma.report.findUniqueOrThrow({ where: { id: report.id } })).status).toBe("DISMISSED");
    expect(await errorCode(await decide(community.name, report.id, { decision: "dismiss" }, ownerToken), 409)).toBe("CONFLICT");
  });

  it("resolves with a mute: removes the comment, mutes its author and logs both", async () => {
    const { community, comment, author, reporter, owner, ownerToken } = await setup();
    const report = await fileReport(reporter.id, community, { commentId: comment.id }, author.id);
    await json<MessageResponse>(
      await decide(community.name, report.id, { decision: "resolve", action: "mute_7d", reason: "  Rude  " }, ownerToken),
      200
    );
    expect((await prisma.report.findUniqueOrThrow({ where: { id: report.id } })).status).toBe("RESOLVED");
    expect((await prisma.comment.findUniqueOrThrow({ where: { id: comment.id } })).removedByMod).toBe(true);
    const mute = await prisma.communityRestriction.findFirstOrThrow({ where: { communityId: community.id, userId: author.id } });
    expect(mute).toMatchObject({ type: "MUTE", reason: "Rude", moderatorId: owner.id });
    expect(await prisma.modLog.count({ where: { communityId: community.id, moderatorId: owner.id } })).toBeGreaterThan(0);
  });

  it("refuses to resolve post and comment reports without 'manage posts' (#407)", async () => {
    const { community, post, comment, author, reporter } = await setup();
    const mod = await makeAppUser();
    await makeModerator(mod, community, { canRestrictUsers: true, canManageSettings: true });
    const token = await tokenFor(mod);
    for (const target of [{ postId: post.id }, { commentId: comment.id }]) {
      const report = await fileReport(reporter.id, community, target, author.id);
      expect(await errorCode(await decide(community.name, report.id, { decision: "resolve", action: "mute_1d" }, token), 403)).toBe("FORBIDDEN");
      expect((await prisma.report.findUniqueOrThrow({ where: { id: report.id } })).status).toBe("PENDING");
      await json<MessageResponse>(await decide(community.name, report.id, { decision: "dismiss" }, token), 200);
    }
    expect((await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).isDeleted).toBe(false);
    expect((await prisma.comment.findUniqueOrThrow({ where: { id: comment.id } })).isDeleted).toBe(false);
    expect(await prisma.communityRestriction.count({ where: { communityId: community.id } })).toBe(0);
  });

  it("refuses bad decisions, non-moderators and reports from another community", async () => {
    const { community, post, author, reporter, member, owner, ownerToken } = await setup();
    const report = await fileReport(reporter.id, community, { postId: post.id }, author.id);
    expect(await errorCode(await decide(community.name, report.id, { decision: "maybe" }, ownerToken), 400)).toBe("INVALID");
    expect(await errorCode(await decide(community.name, report.id, { decision: "resolve", action: "exile" }, ownerToken), 400)).toBe("INVALID");
    expect(await errorCode(await decide(community.name, report.id, { decision: "dismiss" }, await tokenFor(member)), 403)).toBe("FORBIDDEN");

    const other = await makeCommunity(owner);
    expect(await errorCode(await decide(other.name, report.id, { decision: "dismiss" }, ownerToken), 400)).toBe("INVALID");
    expect(await errorCode(await decide(community.name, "not-a-uuid", { decision: "dismiss" }, ownerToken), 404)).toBe("NOT_FOUND");
  });
});

describe("removing and pinning", () => {
  it("removes posts and comments with a reason in the mod log", async () => {
    const { community, post, comment, ownerToken } = await setup();
    await json<MessageResponse>(await removeComment(community.name, comment.id, { reason: "Spam" }, ownerToken), 200);
    await json<MessageResponse>(await removePost(community.name, post.id, {}, ownerToken), 200);

    expect(await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).toMatchObject({ status: "REMOVED", isDeleted: true });
    expect(await prisma.comment.findUniqueOrThrow({ where: { id: comment.id } })).toMatchObject({ isDeleted: true, removedByMod: true });
    const log = await prisma.modLog.findFirstOrThrow({ where: { targetCommentId: comment.id } });
    expect(log).toMatchObject({ action: "REMOVE_COMMENT", details: { reason: "Spam" } });

    expect(await errorCode(await removePost(community.name, post.id, {}, ownerToken), 404)).toBe("NOT_FOUND");
  });

  it("pins and unpins, setting rather than toggling", async () => {
    const { community, post, ownerToken } = await setup();
    await json<MessageResponse>(await pin(community.name, post.id, true, ownerToken), 200);
    expect((await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).isPinned).toBe(true);
    await json<MessageResponse>(await pin(community.name, post.id, false, ownerToken), 200);
    expect((await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).isPinned).toBe(false);
    expect(await errorCode(await pin(community.name, post.id, "yes", ownerToken), 400)).toBe("INVALID");
  });

  it("refuses moderators without 'manage posts', and members", async () => {
    const { community, post, comment, member } = await setup();
    const mod = await makeAppUser();
    await makeModerator(mod, community, { canRestrictUsers: true });
    const modToken = await tokenFor(mod);
    expect(await errorCode(await removePost(community.name, post.id, {}, modToken), 403)).toBe("FORBIDDEN");
    expect(await errorCode(await removeComment(community.name, comment.id, {}, modToken), 403)).toBe("FORBIDDEN");
    expect(await errorCode(await pin(community.name, post.id, true, await tokenFor(member)), 403)).toBe("FORBIDDEN");
    expect((await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).status).not.toBe("REMOVED");
  });

  it("shows a removed post's photos only to moderators of its community", async () => {
    const { community, post, owner, member, ownerToken } = await setup();
    await json<MessageResponse>(await removePost(community.name, post.id, {}, ownerToken), 200);
    expect(await json<HiddenPhotosResponse>(await photos(community.name, post.id, ownerToken), 200)).toEqual({ items: [], withheld: 0 });
    expect(await errorCode(await photos(community.name, post.id, await tokenFor(member)), 404)).toBe("NOT_FOUND");
    const other = await makeCommunity(owner);
    expect(await errorCode(await photos(other.name, post.id, ownerToken), 404)).toBe("NOT_FOUND");
  });
});

describe("link previews (#104)", () => {
  async function linkSetup() {
    const s = await setup();
    const preview = await prisma.linkPreview.create({
      data: {
        url: `https://example.org/${s.post.id}`,
        status: "READY",
        title: "Article",
        imageVariants: { md: { key: `links/${s.post.id}/v1/md.webp`, width: 640, height: 360, bytes: 1, mime: "image/webp" } },
      },
    });
    await prisma.post.update({ where: { id: s.post.id }, data: { linkUrl: preview.url, linkPreviewId: preview.id } });
    return { ...s, preview };
  }

  it("hides and shows a post's preview, setting rather than toggling", async () => {
    const { community, post, preview, member, ownerToken } = await linkSetup();
    await json<MessageResponse>(await hidePreview(community.name, post.id, true, ownerToken), 200);
    expect(await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).toMatchObject({ linkPreviewHiddenByMod: true, linkPreviewId: null });
    expect(await errorCode(await hidePreview(community.name, post.id, true, ownerToken), 409)).toBe("CONFLICT");
    await json<MessageResponse>(await hidePreview(community.name, post.id, false, ownerToken), 200);
    expect(await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).toMatchObject({ linkPreviewHiddenByMod: false, linkPreviewId: preview.id });
    expect(await errorCode(await hidePreview(community.name, post.id, "yes", ownerToken), 400)).toBe("INVALID");
    expect(await errorCode(await hidePreview(community.name, post.id, true, await tokenFor(member)), 403)).toBe("FORBIDDEN");
  });

  it("removes a preview image only for global moderators", async () => {
    const { community, post, preview, ownerToken } = await linkSetup();
    expect(await errorCode(await removePreviewImage(community.name, post.id, ownerToken), 403)).toBe("FORBIDDEN");
    const admin = await makeAppUser();
    await makeGlobalModerator(admin);
    await json<MessageResponse>(await removePreviewImage(community.name, post.id, await tokenFor(admin)), 200);
    expect(await prisma.linkPreview.findUniqueOrThrow({ where: { id: preview.id } })).toMatchObject({ imageVariants: null, imageRemovedById: admin.id });
  });
});

describe("bans and mutes", () => {
  it("mutes for some days, bans, lists them and lifts them", async () => {
    const { community, author, member, ownerToken } = await setup();
    const before = Date.now();
    await json<MessageResponse>(await restrict(community.name, { username: author.username, type: "MUTE", days: 3 }, ownerToken), 201);
    await json<MessageResponse>(await restrict(community.name, { username: `@${member.username}`, type: "BAN", reason: "Threats" }, ownerToken), 201);

    const data = await json<ModerationPanelResponse>(await panel(community.name, ownerToken), 200);
    const mute = data.restrictions.find((r) => r.type === "MUTE")!;
    const ban = data.restrictions.find((r) => r.type === "BAN")!;
    expect(mute.user.id).toBe(author.id);
    const days = (Date.parse(mute.expiresAt!) - before) / 86_400_000;
    expect(days).toBeGreaterThan(2.99);
    expect(days).toBeLessThan(3.01);
    expect(ban).toMatchObject({ reason: "Threats", expiresAt: null, user: { id: member.id } });

    expect(await errorCode(await restrict(community.name, { username: author.username, type: "MUTE" }, ownerToken), 409)).toBe("CONFLICT");

    await json<MessageResponse>(await lift(community.name, ban.id, ownerToken), 200);
    expect(await prisma.communityRestriction.count({ where: { id: ban.id } })).toBe(0);
    expect(await prisma.modLog.count({ where: { communityId: community.id, action: "UNBAN_USER" } })).toBe(1);
  });

  it("refuses moderators without 'restrict users', unknown users and bad input", async () => {
    const { community, author, ownerToken } = await setup();
    const mod = await makeAppUser();
    await makeModerator(mod, community, { canManagePosts: true });
    const modToken = await tokenFor(mod);
    expect(await errorCode(await restrict(community.name, { username: author.username, type: "BAN" }, modToken), 403)).toBe("FORBIDDEN");
    expect(await errorCode(await restrict(community.name, { username: "nobody_here_zz", type: "BAN" }, ownerToken), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await restrict(community.name, { username: author.username, type: "KICK" }, ownerToken), 400)).toBe("INVALID");
    expect(await errorCode(await restrict(community.name, { username: author.username, type: "MUTE", days: 0 }, ownerToken), 400)).toBe("INVALID");

    await json<MessageResponse>(await restrict(community.name, { username: author.username, type: "BAN", reason: "Threats" }, ownerToken), 201);
    const ban = await prisma.communityRestriction.findFirstOrThrow({ where: { communityId: community.id } });
    expect(await errorCode(await lift(community.name, ban.id, modToken), 403)).toBe("FORBIDDEN");
  });
});
