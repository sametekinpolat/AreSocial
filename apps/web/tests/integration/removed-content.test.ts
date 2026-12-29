import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GET as removedCommentsRoute } from "@/app/api/v1/communities/[name]/moderation/removed/comments/route";
import { GET as removedPostsRoute } from "@/app/api/v1/communities/[name]/moderation/removed/posts/route";
import { POST as restoreCommentRoute } from "@/app/api/v1/communities/[name]/moderation/comments/[id]/restore/route";
import { POST as restorePostRoute } from "@/app/api/v1/communities/[name]/moderation/posts/[id]/restore/route";
import { getModerationContext } from "@/lib/moderation/permissions";
import { prisma } from "@/lib/prisma";
import { finalizeAccountDeletion } from "@/lib/services/account-deletion-final";
import { deleteComment } from "@/lib/services/comments";
import { getPanelContent } from "@/lib/services/moderated-content";
import { deleteCommunity, removeComment, removePost, setPostPinned } from "@/lib/services/moderation";
import { listNotifications } from "@/lib/services/notifications";
import { deletePost } from "@/lib/services/posts";
import { getRemovedComments, getRemovedPosts, restoreComment, restorePost } from "@/lib/services/removed-content";
import { reportPost, reviewPlatformReport } from "@/lib/services/reports";
import type { MessageResponse, ModerationRemovedComment, ModerationRemovedPost, Page } from "@aresocial/shared/api";
import { moderationNoticeText, RESTORE_WINDOW_DAYS } from "@aresocial/shared/moderation";
import { REPORT_LIMITS } from "@aresocial/shared/validations/report";
import { ctx, errorCode, json, makeAppUser, postJson, request, tokenFor } from "./api-helpers";
import { expectFail, expectOk, join, makeComment, makeCommunity, makeGlobalModerator, makeImageUpload, makeModerator, makePost, makeUser } from "./factories";

/** Restoring what a moderator removed (#454). */

const DAY = 24 * 60 * 60 * 1000;

async function world() {
  const [owner, mod, other, globalMod, member] = await Promise.all([makeUser(), makeUser(), makeUser(), makeUser(), makeUser()]);
  const community = await makeCommunity(owner);
  await makeModerator(mod, community, { canManagePosts: true });
  await makeModerator(other, community, { canRestrictUsers: true });
  await makeGlobalModerator(globalMod);
  await join(member, community);
  const post = await makePost(member, community);
  const comment = await makeComment(member, post);
  return { owner, mod, other, globalMod, member, community, post, comment };
}

const KINDS = {
  post: {
    remove: removePost,
    restore: restorePost,
    deleteOwn: deletePost,
    find: (id: string) => prisma.post.findUniqueOrThrow({ where: { id } }),
    age: (id: string, removedAt: Date) => prisma.post.update({ where: { id }, data: { removedAt } }),
    make: async (author: { id: string }, w: { community: { id: string } }) => makePost(author, w.community),
  },
  comment: {
    remove: removeComment,
    restore: restoreComment,
    deleteOwn: deleteComment,
    find: (id: string) => prisma.comment.findUniqueOrThrow({ where: { id } }),
    age: (id: string, removedAt: Date) => prisma.comment.update({ where: { id }, data: { removedAt } }),
    make: (author: { id: string }, w: { post: { id: string } }) => makeComment(author, w.post),
  },
};

describe.each(["post", "comment"] as const)("restoring a %s", (what) => {
  const kind = KINDS[what];

  it("brings back what the community removed, logs it and tells the author", async () => {
    const w = await world();
    const { id } = w[what];
    expectOk(await kind.remove(w.owner.id, id, w.community.id, "Spam"));
    expect(await kind.find(id)).toMatchObject({ isDeleted: true, removalLevel: "COMMUNITY", removedById: w.owner.id });
    await prisma.notification.deleteMany();

    expectOk(await kind.restore(w.mod.id, id, w.community.id, "  My mistake  "));
    expect(await kind.find(id)).toMatchObject({ isDeleted: false, removalLevel: null, removedAt: null, removedById: null });
    if (what === "post") expect(await prisma.post.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: "PUBLISHED" });
    else expect(await prisma.comment.findUniqueOrThrow({ where: { id } })).toMatchObject({ removedByMod: false });

    expect(await prisma.modLog.findFirstOrThrow({ where: { action: what === "post" ? "RESTORE_POST" : "RESTORE_COMMENT" } })).toMatchObject({
      moderatorId: w.mod.id,
      details: { reason: "My mistake" },
      ...(what === "post" ? { targetPostId: id } : { targetCommentId: id }),
    });
    const [notice, ...rest] = await listNotifications(w.member.id);
    expect(rest).toEqual([]);
    expect(moderationNoticeText(notice)).toMatch(new RegExp(`^A moderator restored your ${what}.* in c/.*\\. Reason: My mistake$`));
  });

  it("follows who removed it", async () => {
    const w = await world();
    const { id } = w[what];
    expectOk(await kind.remove(w.globalMod.id, id, w.community.id));
    for (const actor of [w.owner, w.mod]) expectFail(await kind.restore(actor.id, id, w.community.id), "FORBIDDEN");
    for (const actor of [w.other, w.member]) expectFail(await kind.restore(actor.id, id, w.community.id), "FORBIDDEN");
    await kind.age(id, new Date(0));
    expectOk(await kind.restore(w.globalMod.id, id, w.community.id));

    expectOk(await kind.remove(w.mod.id, id, w.community.id));
    expectFail(await kind.restore(w.other.id, id, w.community.id), "FORBIDDEN");
    expectOk(await kind.restore(w.globalMod.id, id, w.community.id));
  });

  it("lets the community restore for a limited time only", async () => {
    const w = await world();
    const { id } = w[what];
    expectOk(await kind.remove(w.mod.id, id, w.community.id));
    await kind.age(id, new Date(Date.now() - RESTORE_WINDOW_DAYS * DAY - 60_000));
    expect(await kind.restore(w.owner.id, id, w.community.id)).toMatchObject({ code: "FORBIDDEN", error: expect.stringContaining("30 days") });
    await kind.age(id, new Date(Date.now() - RESTORE_WINDOW_DAYS * DAY + 60_000));
    expectOk(await kind.restore(w.owner.id, id, w.community.id));
  });

  it("never restores what its author deleted", async () => {
    const w = await world();
    const { id } = w[what];
    expectOk(await kind.deleteOwn(w.member.id, id));
    for (const actor of [w.owner, w.mod, w.globalMod]) expectFail(await kind.restore(actor.id, id, w.community.id), "FORBIDDEN");
    expect((await kind.find(id)).isDeleted).toBe(true);
  });

  it("lets moderators restore their own only when it was their decision, or nobody else could decide", async () => {
    const w = await world();
    const { id } = await kind.make(w.owner, w);
    expectOk(await kind.remove(w.owner.id, id, w.community.id));
    expectOk(await kind.restore(w.owner.id, id, w.community.id));

    expectOk(await kind.remove(w.mod.id, id, w.community.id));
    expect(await kind.restore(w.owner.id, id, w.community.id)).toMatchObject({ code: "FORBIDDEN", error: expect.stringContaining("another moderator") });
    // The only one left who manages posts.
    await prisma.communityModerator.delete({ where: { userId_communityId: { userId: w.mod.id, communityId: w.community.id } } });
    expectOk(await kind.restore(w.owner.id, id, w.community.id));

    expectOk(await kind.remove(w.globalMod.id, id, w.community.id));
    expectFail(await kind.restore(w.owner.id, id, w.community.id), "FORBIDDEN");
  });

  it("restores once when two moderators do it at the same time", async () => {
    const w = await world();
    const { id } = w[what];
    expectOk(await kind.remove(w.mod.id, id, w.community.id));
    await prisma.notification.deleteMany();
    const results = await Promise.all([w.owner, w.mod, w.globalMod].map((m) => kind.restore(m.id, id, w.community.id)));
    expect(results.map((r) => (r.ok ? "ok" : r.code)).sort()).toEqual(["CONFLICT", "CONFLICT", "ok"]);
    expect(await prisma.modLog.count({ where: { action: { in: ["RESTORE_POST", "RESTORE_COMMENT"] } } })).toBe(1);
    expect(await prisma.notification.count()).toBe(1);
  });

  it("refuses another community's, and a deleted community's", async () => {
    const w = await world();
    const elsewhere = await makeCommunity(w.mod);
    const { id } = w[what];
    expectOk(await kind.remove(w.owner.id, id, w.community.id));
    expectFail(await kind.restore(w.mod.id, id, elsewhere.id), "NOT_FOUND");
    expectOk(await deleteCommunity(w.owner.id, w.community.id));
    expectFail(await kind.restore(w.globalMod.id, id, w.community.id), "FORBIDDEN");
  });

  it("can't be restored once its author's account took their content along", async () => {
    const w = await world();
    const { id } = w[what];
    expectOk(await kind.remove(w.mod.id, id, w.community.id));
    await prisma.user.update({ where: { id: w.member.id }, data: { deletionScheduledAt: new Date(0), deletionRemovesContent: true } });
    expect(await finalizeAccountDeletion(w.member.id)).toBe(true);
    expectFail(await kind.restore(w.globalMod.id, id, w.community.id), "FORBIDDEN");
  });
});

describe("what comes back with a post", () => {
  it("is its votes, comments and place in the post count, but not its pin", async () => {
    const w = await world();
    await prisma.post.update({ where: { id: w.post.id }, data: { upvotes: 7 } });
    expectOk(await setPostPinned(w.mod.id, w.post.id, w.community.id, true));
    const count = async () => (await prisma.community.findUniqueOrThrow({ where: { id: w.community.id } })).postCount;
    expect(await count()).toBe(1);
    expectOk(await removePost(w.mod.id, w.post.id, w.community.id));
    expect(await count()).toBe(0);
    expectOk(await restorePost(w.mod.id, w.post.id, w.community.id));
    expect(await count()).toBe(1);
    expect(await prisma.post.findUniqueOrThrow({ where: { id: w.post.id } })).toMatchObject({ upvotes: 7, isPinned: false });
    expect((await prisma.comment.findUniqueOrThrow({ where: { id: w.comment.id } })).isDeleted).toBe(false);
  });

  it("is its photos, except blocked files", async () => {
    const w = await world();
    const [good, blocked] = [await makeImageUpload(w.member), await makeImageUpload(w.member)];
    const attach = (id: string, sha256: string) =>
      prisma.media.update({ where: { id }, data: { postId: w.post.id, attachedAt: new Date(), sha256 } });
    await attach(good.id, "a".repeat(64));
    await attach(blocked.id, "b".repeat(64));
    await prisma.blockedMediaHash.create({ data: { sha256: "b".repeat(64), reason: "Known bad", blockedById: w.globalMod.id } });

    expectOk(await removePost(w.globalMod.id, w.post.id, w.community.id));
    expectOk(await restorePost(w.globalMod.id, w.post.id, w.community.id));
    const access = async (id: string) => (await prisma.media.findUniqueOrThrow({ where: { id } })).access;
    expect(await access(good.id)).toBe("PUBLIC");
    expect(await access(blocked.id)).toBe("ADMINS");
  });
});

describe("a site-wide removal of something the community already removed", () => {
  it("becomes the AreSocial team's, so the community can't undo it", async () => {
    const w = await world();
    expectOk(await reportPost(w.other.id, w.post.id, { category: "HATE" }));
    expectOk(await removePost(w.mod.id, w.post.id, w.community.id));
    const report = await prisma.report.findFirstOrThrow();
    expect(report.platformStatus).toBe("PENDING");
    expectOk(await reviewPlatformReport(w.globalMod.id, report.id, "remove", "Hate"));

    expect(await prisma.post.findUniqueOrThrow({ where: { id: w.post.id } })).toMatchObject({ removalLevel: "PLATFORM", removedById: w.globalMod.id });
    expect(await prisma.modLog.count({ where: { action: "REMOVE_POST", targetPostId: w.post.id } })).toBe(2);
    expectFail(await restorePost(w.mod.id, w.post.id, w.community.id), "FORBIDDEN");
  });

  it("changes nothing when its author deleted it", async () => {
    const w = await world();
    expectOk(await reportPost(w.other.id, w.post.id, { category: "HATE" }));
    expectOk(await deletePost(w.member.id, w.post.id));
    const report = await prisma.report.findFirstOrThrow();
    expectOk(await reviewPlatformReport(w.globalMod.id, report.id, "remove", "Hate"));
    expect((await prisma.post.findUniqueOrThrow({ where: { id: w.post.id } })).removalLevel).toBeNull();
  });
});

describe("the Removed lists", () => {
  it("page through everything moderators removed, latest first, and leave out what authors deleted", async () => {
    const w = await world();
    const total = REPORT_LIMITS.contentPageSize + 2;
    const start = Date.now() - DAY;
    const at = (i: number) => new Date(start + i * 60_000);
    await prisma.comment.createMany({
      data: Array.from({ length: total }, (_, i) => ({
        body: `c${i}`, postId: w.post.id, userId: w.member.id, isDeleted: true, removedByMod: true,
        // Two share a time, so the order needs the id as well.
        removalLevel: "COMMUNITY" as const, removedAt: at(Math.max(1, i)), removedById: w.mod.id,
      })),
    });
    expectOk(await deleteComment(w.member.id, w.comment.id));

    const first = expectOk(await getRemovedComments(w.mod.id, w.community.id));
    expect(first.items).toHaveLength(REPORT_LIMITS.contentPageSize);
    expect(first.items[0]).toMatchObject({ body: `c${total - 1}`, post: { id: w.post.id }, removal: { by: { id: w.mod.id }, byTeam: false } });
    const second = expectOk(await getRemovedComments(w.mod.id, w.community.id, first.nextCursor));
    expect(second.nextCursor).toBeNull();
    expect(new Set([...first.items, ...second.items].map((c) => c.id)).size).toBe(total);
    expectFail(await getRemovedPosts(w.mod.id, w.community.id, first.nextCursor), "INVALID");
    expectFail(await getRemovedComments(w.other.id, w.community.id), "FORBIDDEN");
  });

  it("give a removed post's text and say why it can't be restored", async () => {
    const w = await world();
    expectOk(await removePost(w.globalMod.id, w.post.id, w.community.id));
    const [seen] = expectOk(await getRemovedPosts(w.mod.id, w.community.id)).items;
    expect(seen).toMatchObject({ id: w.post.id, body: "Body", removal: { byTeam: true, blocked: expect.stringContaining("AreSocial team") } });
    expect(expectOk(await getRemovedPosts(w.globalMod.id, w.community.id)).items[0].removal.blocked).toBeNull();
  });

  it("leave out what was removed more than 30 days ago, except for global moderators", async () => {
    const w = await world();
    expectOk(await removePost(w.mod.id, w.post.id, w.community.id));
    expectOk(await removeComment(w.globalMod.id, w.comment.id, w.community.id));
    const seen = async (viewer: { id: string }) => {
      const panel = await getPanelContent(w.community.id, await getModerationContext(viewer.id, w.community.id));
      return [
        expectOk(await getRemovedPosts(viewer.id, w.community.id)).items.length,
        expectOk(await getRemovedComments(viewer.id, w.community.id)).items.length,
        panel.posts.length,
        panel.comments.length,
      ];
    };
    expect(await seen(w.owner)).toEqual([1, 1, 1, 1]);
    const old = new Date(Date.now() - RESTORE_WINDOW_DAYS * DAY - 60_000);
    await KINDS.post.age(w.post.id, old);
    await KINDS.comment.age(w.comment.id, old);
    expect(await seen(w.owner)).toEqual([0, 0, 0, 0]);
    expect(await seen(w.globalMod)).toEqual([1, 1, 1, 1]);
  });

  it("the panel says who took something down", async () => {
    const w = await world();
    const mine = await makePost(w.member, w.community);
    expectOk(await deletePost(w.member.id, mine.id));
    expectOk(await removePost(w.mod.id, w.post.id, w.community.id));
    await prisma.comment.update({ where: { id: w.comment.id }, data: { isDeleted: true, removedByMod: true } });
    const panel = await getPanelContent(w.community.id, await getModerationContext(w.mod.id, w.community.id));
    expect(Object.fromEntries(panel.posts.map((p) => [p.id, p.goneBy]))).toEqual({ [mine.id]: "AUTHOR", [w.post.id]: "MODERATOR" });
    expect(panel.comments[0].goneBy).toBe("UNKNOWN");
  });
});

describe("the API", () => {
  it("lists and restores posts and comments", async () => {
    const owner = await makeAppUser();
    const member = await makeAppUser();
    const community = await makeCommunity(owner);
    await join(member, community);
    const post = await makePost(member, community);
    const comment = await makeComment(member, post);
    expectOk(await removeComment(owner.id, comment.id, community.id));
    expectOk(await removePost(owner.id, post.id, community.id));
    const token = await tokenFor(owner);
    const { name } = community;
    const base = `/api/v1/communities/${name}/moderation`;

    const posts = await json<Page<ModerationRemovedPost>>(await removedPostsRoute(request(`${base}/removed/posts`, { token }), ctx({ name })), 200);
    expect(posts.items.map((p) => p.id)).toEqual([post.id]);
    const comments = await json<Page<ModerationRemovedComment>>(await removedCommentsRoute(request(`${base}/removed/comments`, { token }), ctx({ name })), 200);
    expect(comments.items.map((c) => c.id)).toEqual([comment.id]);

    const restore = (route: typeof restorePostRoute, kind: string, id: string, as?: string) =>
      route(postJson(`${base}/${kind}/${id}/restore`, { reason: "Oops" }, { token: as }), ctx({ name, id }));
    expect(await errorCode(await restore(restorePostRoute, "posts", post.id, await tokenFor(member)), 403)).toBe("FORBIDDEN");
    expect(await json<MessageResponse>(await restore(restorePostRoute, "posts", post.id, token), 200)).toEqual({ message: "Post restored." });
    expect(await json<MessageResponse>(await restore(restoreCommentRoute, "comments", comment.id, token), 200)).toEqual({ message: "Comment restored." });
    expect(await errorCode(await restore(restorePostRoute, "posts", post.id, token), 409)).toBe("CONFLICT");
  });
});

describe("removals from before (#454's migration)", () => {
  const sql = readFileSync(new URL("../../prisma/migrations/20270118150000_restore_removed/migration.sql", import.meta.url), "utf8");
  const updates = sql.split(/;\s*\n/).filter((s) => /^UPDATE /m.test(s));

  it("are filled in from the mod log, and unclear ones stay empty", async () => {
    expect(updates).toHaveLength(2);
    const w = await world();
    const gone = { isDeleted: true, status: "REMOVED" as const };
    const removedPost = async (moderatorId: string, details?: object) => {
      const post = await makePost(w.member, w.community);
      await prisma.post.update({ where: { id: post.id }, data: gone });
      await prisma.modLog.create({ data: { action: "REMOVE_POST", communityId: w.community.id, moderatorId, targetPostId: post.id, details } });
      return post.id;
    };
    const removedComment = async (details: object, removedByMod = true) => {
      const comment = await makeComment(w.member, w.post);
      await prisma.comment.update({ where: { id: comment.id }, data: { isDeleted: true, removedByMod } });
      await prisma.modLog.create({ data: { action: "REMOVE_COMMENT", communityId: w.community.id, moderatorId: w.mod.id, targetCommentId: comment.id, details } });
      return comment.id;
    };
    const byMod = await removedPost(w.mod.id, { via: "report_resolve" });
    const byGlobal = await removedPost(w.globalMod.id);
    const byReport = await removedPost(w.mod.id, { via: "platform_report" });
    const byAuthor = (await makePost(w.member, w.community)).id;
    await prisma.post.update({ where: { id: byAuthor }, data: gone });
    const direct = await removedComment({ reason: null });
    const unclear = await removedComment({ via: "report_resolve" });

    for (const update of updates) await prisma.$executeRawUnsafe(update);

    const level = async (id: string) => (await prisma.post.findUniqueOrThrow({ where: { id } })).removalLevel;
    expect([await level(byMod), await level(byGlobal), await level(byReport), await level(byAuthor), await level(w.post.id)]).toEqual([
      "COMMUNITY", "PLATFORM", "PLATFORM", null, null,
    ]);
    const comments = await prisma.comment.findMany({ where: { id: { in: [direct, unclear] } } });
    expect(comments.find((c) => c.id === direct)).toMatchObject({ removalLevel: "COMMUNITY", removedById: w.mod.id, removedAt: expect.any(Date) });
    expect(comments.find((c) => c.id === unclear)!.removalLevel).toBeNull();
  });
});
