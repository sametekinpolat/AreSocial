import { describe, expect, it } from "vitest";
import { GET as commentsRoute } from "@/app/api/v1/communities/[name]/moderation/comments/route";
import { GET as postsRoute } from "@/app/api/v1/communities/[name]/moderation/posts/route";
import { prisma } from "@/lib/prisma";
import { deleteComment } from "@/lib/services/comments";
import { getModeratedComments, getModeratedPosts } from "@/lib/services/moderated-content";
import { removeComment, removePost, setPostPinned } from "@/lib/services/moderation";
import { deletePost } from "@/lib/services/posts";
import { getRemovedPosts } from "@/lib/services/removed-content";
import type { ModerationCommentsResponse, ModerationPostsResponse } from "@aresocial/shared/api";
import { RESTORE_WINDOW_DAYS } from "@aresocial/shared/moderation";
import { REPORT_LIMITS } from "@aresocial/shared/validations/report";
import { ctx, errorCode, json, makeAppUser, request, tokenFor } from "./api-helpers";
import { expectFail, expectOk, hoursFromNow, join, makeComment, makeCommunity, makeGlobalModerator, makeModerator, makePost, makeUser } from "./factories";

/** The mod tools' Posts and Comments tabs cover the whole community, a page at a time (#463). */

const DAY = 24 * 60 * 60 * 1000;

async function world() {
  const [owner, mod, other, globalMod, member] = await Promise.all([makeUser(), makeUser(), makeUser(), makeUser(), makeUser()]);
  const community = await makeCommunity(owner);
  await makeModerator(mod, community, { canManagePosts: true });
  await makeModerator(other, community, { canRestrictUsers: true, canManageSettings: true });
  await makeGlobalModerator(globalMod);
  await join(member, community);
  const post = await makePost(member, community, "The first post");
  const comment = await makeComment(member, post);
  return { owner, mod, other, globalMod, member, community, post, comment };
}
type World = Awaited<ReturnType<typeof world>>;

/** Posts a minute apart, newer than everything else; every two share a time, so the order needs the id as well. */
const addPosts = (w: World, count: number) =>
  prisma.post.createMany({
    data: Array.from({ length: count }, (_, i) => ({
      title: `p${i}`,
      status: "PUBLISHED" as const,
      communityId: w.community.id,
      userId: w.member.id,
      createdAt: new Date(Date.now() + Math.floor(i / 2) * 60_000 + 60_000),
    })),
  });

const addComments = (w: World, count: number) =>
  prisma.comment.createMany({
    data: Array.from({ length: count }, (_, i) => ({
      body: `c${i}`,
      postId: w.post.id,
      userId: w.member.id,
      createdAt: new Date(Date.now() + Math.floor(i / 2) * 60_000 + 60_000),
    })),
  });

/** Every page of a list, in order. */
async function readAll<T extends { id: string; createdAt: string }>(
  load: (cursor: string | null) => Promise<Parameters<typeof expectOk<{ items: T[]; nextCursor: string | null }>>[0]>
) {
  const items: T[] = [];
  let cursor: string | null = null;
  do {
    const page: { items: T[]; nextCursor: string | null } = expectOk(await load(cursor));
    expect(page.items.length).toBeLessThanOrEqual(REPORT_LIMITS.contentPageSize);
    items.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor);
  return items;
}
const allPosts = (w: World, viewer: { id: string }, filter: "all" | "pinned" = "all") =>
  readAll((cursor) => getModeratedPosts(viewer.id, w.community.id, { filter, cursor }));
const allComments = (w: World, viewer: { id: string }) => readAll((cursor) => getModeratedComments(viewer.id, w.community.id, cursor));

const newestFirst = (items: { id: string; createdAt: string }[]) =>
  [...items].sort((a, b) => (a.createdAt === b.createdAt ? (a.id < b.id ? 1 : -1) : a.createdAt < b.createdAt ? 1 : -1)).map((i) => i.id);

describe("more than 100 newer items", () => {
  it("every post is reached, newest first, without gaps or repeats", async () => {
    const w = await world();
    await addPosts(w, 105);
    const posts = await allPosts(w, w.mod);
    expect(new Set(posts.map((p) => p.id)).size).toBe(106);
    expect(posts.map((p) => p.id)).toEqual(newestFirst(posts));
    expect(posts.at(-1)?.id).toBe(w.post.id);
  });

  it("every comment is reached, newest first, without gaps or repeats", async () => {
    const w = await world();
    await addComments(w, 105);
    const comments = await allComments(w, w.mod);
    expect(new Set(comments.map((c) => c.id)).size).toBe(106);
    expect(comments.map((c) => c.id)).toEqual(newestFirst(comments));
    expect(comments.at(-1)).toMatchObject({ id: w.comment.id, post: { id: w.post.id, title: "The first post" } });
  });

  it("an old pinned post is under Pinned, counted under any filter, and can be unpinned", async () => {
    const w = await world();
    expectOk(await setPostPinned(w.mod.id, w.post.id, w.community.id, true));
    await addPosts(w, 105);
    expect(expectOk(await getModeratedPosts(w.mod.id, w.community.id, { filter: "all" })).pinned).toBe(1);
    expect((await allPosts(w, w.mod, "pinned")).map((p) => p.id)).toEqual([w.post.id]);

    expectOk(await setPostPinned(w.mod.id, w.post.id, w.community.id, false));
    expect(expectOk(await getModeratedPosts(w.mod.id, w.community.id, { filter: "pinned" }))).toEqual({ items: [], nextCursor: null, pinned: 0 });
  });

  it("an old removed post is under Removed and at the end of All", async () => {
    const w = await world();
    expectOk(await removePost(w.mod.id, w.post.id, w.community.id));
    await addPosts(w, 105);
    expect(expectOk(await getRemovedPosts(w.mod.id, w.community.id)).items.map((p) => p.id)).toEqual([w.post.id]);
    expect((await allPosts(w, w.mod)).at(-1)).toMatchObject({ id: w.post.id, isDeleted: true });
  });
});

describe("what the lists include", () => {
  it("what moderators removed for 30 days, and for global moderators always", async () => {
    const w = await world();
    const kept = await makePost(w.member, w.community);
    const reply = await makeComment(w.member, kept);
    expectOk(await removePost(w.mod.id, w.post.id, w.community.id));
    expectOk(await removeComment(w.mod.id, w.comment.id, w.community.id));
    const seen = async (viewer: { id: string }) => [
      (await allPosts(w, viewer)).map((p) => p.id),
      (await allComments(w, viewer)).map((c) => c.id),
    ];
    const everything = [[kept.id, w.post.id], [reply.id, w.comment.id]];
    expect(await seen(w.mod)).toEqual(everything);

    const removedAt = new Date(Date.now() - RESTORE_WINDOW_DAYS * DAY - 60_000);
    await prisma.post.update({ where: { id: w.post.id }, data: { removedAt } });
    await prisma.comment.update({ where: { id: w.comment.id }, data: { removedAt } });
    expect(await seen(w.mod)).toEqual([[kept.id], [reply.id]]);
    expect(await seen(w.globalMod)).toEqual(everything);
  });

  it("nothing its author deleted, or that goes with their account", async () => {
    const w = await world();
    const [mine, leaving] = [await makePost(w.member, w.community), await makeUser()];
    await join(leaving, w.community);
    const theirs = await makePost(leaving, w.community);
    await makeComment(leaving, w.post);
    expectOk(await setPostPinned(w.mod.id, theirs.id, w.community.id, true));
    expectOk(await deletePost(w.member.id, mine.id));
    expectOk(await deleteComment(w.member.id, w.comment.id));
    await prisma.user.update({ where: { id: leaving.id }, data: { deletionScheduledAt: new Date(Date.now() + DAY), deletionRemovesContent: true } });
    for (const viewer of [w.mod, w.globalMod]) {
      expect((await allPosts(w, viewer)).map((p) => p.id)).toEqual([w.post.id]);
      expect(await allPosts(w, viewer, "pinned")).toEqual([]);
      expect(await allComments(w, viewer)).toEqual([]);
    }

    // Kept content of a leaving account stays.
    await prisma.user.update({ where: { id: leaving.id }, data: { deletionRemovesContent: false } });
    expect(await allPosts(w, w.mod)).toHaveLength(2);
    expect(await allComments(w, w.mod)).toHaveLength(1);
  });

  it("only pins that count towards the limit under Pinned", async () => {
    const w = await world();
    const ended = await makePost(w.owner, w.community);
    await prisma.event.create({
      data: {
        title: "Over", postId: ended.id, communityId: w.community.id, creatorId: w.owner.id,
        startTime: new Date(hoursFromNow(-3)), endTime: new Date(hoursFromNow(-1)),
      },
    });
    await prisma.post.updateMany({ where: { id: { in: [ended.id, w.post.id] } }, data: { isPinned: true } });
    const page = expectOk(await getModeratedPosts(w.mod.id, w.community.id, { filter: "pinned" }));
    expect(page).toMatchObject({ pinned: 1, items: [{ id: w.post.id, isEvent: false }] });
    expect((await allPosts(w, w.mod)).find((p) => p.id === ended.id)).toMatchObject({ isEvent: true });
  });

  it("nothing of another community", async () => {
    const w = await world();
    const elsewhere = await makePost(w.owner, await makeCommunity(w.owner));
    await makeComment(w.owner, elsewhere);
    expect(await allPosts(w, w.mod)).toHaveLength(1);
    expect(await allComments(w, w.mod)).toHaveLength(1);
  });

  it("a deleted community's posts, pinned ones too, for global moderators", async () => {
    const w = await world();
    expectOk(await setPostPinned(w.mod.id, w.post.id, w.community.id, true));
    await prisma.community.update({ where: { id: w.community.id }, data: { deletedAt: new Date() } });
    expect(await allPosts(w, w.globalMod)).toHaveLength(1);
    expect(await allPosts(w, w.globalMod, "pinned")).toHaveLength(1);
    expectFail(await getModeratedPosts(w.mod.id, w.community.id, { filter: "all" }), "FORBIDDEN");
  });
});

describe("access", () => {
  it("needs 'manage posts' on every page", async () => {
    const w = await world();
    await addPosts(w, REPORT_LIMITS.contentPageSize + 1);
    await addComments(w, REPORT_LIMITS.contentPageSize + 1);
    const posts = expectOk(await getModeratedPosts(w.mod.id, w.community.id, { filter: "all" }));
    const comments = expectOk(await getModeratedComments(w.mod.id, w.community.id));
    await prisma.communityModerator.updateMany({ where: { userId: w.mod.id }, data: { canManagePosts: false } });
    for (const viewer of [w.mod, w.other, w.member]) {
      expectFail(await getModeratedPosts(viewer.id, w.community.id, { filter: "all" }), "FORBIDDEN");
      expectFail(await getModeratedPosts(viewer.id, w.community.id, { filter: "all", cursor: posts.nextCursor }), "FORBIDDEN");
      expectFail(await getModeratedComments(viewer.id, w.community.id, comments.nextCursor), "FORBIDDEN");
    }
  });

  it("refuses a cursor from another community or list", async () => {
    const w = await world();
    const other = await makeCommunity(w.owner);
    await addPosts(w, REPORT_LIMITS.contentPageSize);
    await addComments(w, REPORT_LIMITS.contentPageSize);
    const posts = expectOk(await getModeratedPosts(w.owner.id, w.community.id, { filter: "all" })).nextCursor;
    const comments = expectOk(await getModeratedComments(w.owner.id, w.community.id)).nextCursor;
    expect(posts && comments).toBeTruthy();
    expectFail(await getModeratedPosts(w.owner.id, other.id, { filter: "all", cursor: posts }), "INVALID");
    expectFail(await getModeratedPosts(w.owner.id, w.community.id, { filter: "pinned", cursor: posts }), "INVALID");
    expectFail(await getModeratedPosts(w.owner.id, w.community.id, { filter: "all", cursor: comments }), "INVALID");
    expectFail(await getModeratedComments(w.owner.id, other.id, comments), "INVALID");
    expectFail(await getRemovedPosts(w.owner.id, w.community.id, posts), "INVALID");
  });
});

describe("the API", () => {
  it("gives posts and comments a page at a time", async () => {
    const owner = await makeAppUser();
    const member = await makeAppUser();
    const community = await makeCommunity(owner);
    await join(member, community);
    const post = await makePost(member, community);
    const comment = await makeComment(member, post);
    const { name } = community;
    const base = `/api/v1/communities/${name}/moderation`;
    const posts = async (query: string, as = owner) => postsRoute(request(`${base}/posts${query}`, { token: await tokenFor(as) }), ctx({ name }));

    const page = await json<ModerationPostsResponse>(await posts(""), 200);
    expect(page).toMatchObject({ nextCursor: null, pinned: 0, items: [{ id: post.id, isDeleted: false, mediaCount: 0, linkUrl: null, flair: null }] });
    expect(await json<ModerationPostsResponse>(await posts("?filter=pinned"), 200)).toEqual({ items: [], nextCursor: null, pinned: 0 });
    expect(await errorCode(await posts("?filter=removed"), 400)).toBe("INVALID");
    expect(await errorCode(await posts("", member), 403)).toBe("FORBIDDEN");

    const comments = async (as = owner) => commentsRoute(request(`${base}/comments`, { token: await tokenFor(as) }), ctx({ name }));
    expect(await json<ModerationCommentsResponse>(await comments(), 200)).toMatchObject({ nextCursor: null, items: [{ id: comment.id, body: comment.body }] });
    expect(await errorCode(await comments(member), 403)).toBe("FORBIDDEN");
  });
});
