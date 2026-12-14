import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { blockUser } from "@/lib/services/blocks";
import { deleteComment } from "@/lib/services/comments";
import { deletePost, getPost } from "@/lib/services/posts";
import { SAVED_PAGE_SIZE, getSavedCommentsPage, getSavedPostsPage, setPostSaved } from "@/lib/services/saved";
import { PUT as savePostRoute } from "@/app/api/v1/posts/[id]/save/route";
import { GET as savedPostsRoute } from "@/app/api/v1/me/saved/posts/route";
import { GET as savedCommentsRoute } from "@/app/api/v1/me/saved/comments/route";
import { PUT as saveCommentRoute } from "@/app/api/v1/comments/[id]/save/route";
import type { Page, SaveResponse, SavedCommentItem } from "@aresocial/shared/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import { expectFail, expectOk, join, makeComment, makeCommunity, makePost } from "./factories";
import { ctx, errorCode, json, makeAppUser, putJson, request, tokenFor } from "./api-helpers";

/** Saving posts and the Saved list (#108). */

const savePost = (id: string, saved: unknown, token?: string) =>
  savePostRoute(putJson(`/api/v1/posts/${id}/save`, { saved }, { token }), ctx({ id }));
const saveComment = (id: string, saved: unknown, token?: string) =>
  saveCommentRoute(putJson(`/api/v1/comments/${id}/save`, { saved }, { token }), ctx({ id }));
const savedPosts = (token?: string, cursor?: string) =>
  savedPostsRoute(request("/api/v1/me/saved/posts", { token, query: cursor ? { cursor } : undefined }), ctx());
const savedComments = (token?: string) => savedCommentsRoute(request("/api/v1/me/saved/comments", { token }), ctx());

async function setup() {
  const author = await makeAppUser();
  const viewer = await makeAppUser();
  const community = await makeCommunity(author);
  const post = await makePost(author, community, "Exam notes");
  return { author, viewer, community, post, token: await tokenFor(viewer) };
}

const ids = (page: Page<{ id: string }>) => page.items.map((item) => item.id);

describe("PUT /api/v1/posts/{id}/save", () => {
  it("saves and unsaves, and is safe to retry", async () => {
    const { viewer, post, token } = await setup();

    expect(await json<SaveResponse>(await savePost(post.id, true, token), 200)).toEqual({ saved: true });
    expect(await json<SaveResponse>(await savePost(post.id, true, token), 200)).toEqual({ saved: true });
    expect(await prisma.savedPost.count({ where: { userId: viewer.id, postId: post.id } })).toBe(1);
    expect((await getPost(post.id, viewer.id))?.isSaved).toBe(true);

    expect(await json<SaveResponse>(await savePost(post.id, false, token), 200)).toEqual({ saved: false });
    expect(await json<SaveResponse>(await savePost(post.id, false, token), 200)).toEqual({ saved: false });
    expect(await prisma.savedPost.count({ where: { userId: viewer.id } })).toBe(0);
    expect((await getPost(post.id, viewer.id))?.isSaved).toBe(false);
  });

  it("tells each viewer only their own state, and guests false", async () => {
    const { author, viewer, post } = await setup();
    expectOk(await setPostSaved(viewer.id, post.id, true));
    expect((await getPost(post.id, viewer.id))?.isSaved).toBe(true);
    expect((await getPost(post.id, author.id))?.isSaved).toBe(false);
    expect((await getPost(post.id, null))?.isSaved).toBe(false);
  });

  it("needs a signed-in user and a valid body", async () => {
    const { post, token } = await setup();
    expect(await errorCode(await savePost(post.id, true), 401)).toBe("UNAUTHORIZED");
    expect(await errorCode(await savePost(post.id, "yes", token), 400)).toBe("INVALID");
  });

  it("can't save a post the viewer can't see", async () => {
    const { author, viewer, community, post, token } = await setup();
    expectOk(await deletePost(author.id, post.id));
    expect(await errorCode(await savePost(post.id, true, token), 404)).toBe("NOT_FOUND");

    // Blocked by the author: as if it doesn't exist. Blocked the author: 403, like GET.
    const theirs = await makePost(author, community);
    expectOk(await blockUser(author.id, { userId: viewer.id }));
    expect(await errorCode(await savePost(theirs.id, true, token), 404)).toBe("NOT_FOUND");
    const other = await makeAppUser();
    await join(other, community);
    const otherPost = await makePost(other, community);
    expectOk(await blockUser(viewer.id, { userId: other.id }));
    expect(await errorCode(await savePost(otherPost.id, true, token), 403)).toBe("FORBIDDEN");
    expect(await prisma.savedPost.count({ where: { userId: viewer.id } })).toBe(0);
  });
});

describe("GET /api/v1/me/saved/posts", () => {
  it("lists your saved posts newest saved first, in pages", async () => {
    const { author, viewer, community, token } = await setup();
    const posts = [];
    for (let i = 0; i < SAVED_PAGE_SIZE + 2; i++) posts.push(await makePost(author, community, `Post ${i}`));
    // Saved in reverse creation order, with distinct times, so save order differs from post order.
    const base = Date.now() - 60_000;
    await prisma.savedPost.createMany({
      data: posts.map((p, i) => ({ userId: viewer.id, postId: p.id, savedAt: new Date(base + (posts.length - i) * 1000) })),
    });

    const first = await json<Page<FeedPostData>>(await savedPosts(token), 200);
    expect(ids(first)).toEqual(posts.slice(0, SAVED_PAGE_SIZE).map((p) => p.id));
    expect(first.items.every((p) => p.isSaved)).toBe(true);
    expect(first.nextCursor).toBeTruthy();

    const second = await json<Page<FeedPostData>>(await savedPosts(token, first.nextCursor!), 200);
    expect(ids(second)).toEqual(posts.slice(SAVED_PAGE_SIZE).map((p) => p.id));
    expect(second.nextCursor).toBeNull();
  });

  it("is private: each user only ever gets their own list", async () => {
    const { author, viewer, post, token } = await setup();
    expectOk(await setPostSaved(author.id, post.id, true));
    expect(ids(await json<Page<FeedPostData>>(await savedPosts(token), 200))).toEqual([]);
    expect(ids(expectOk(await getSavedPostsPage(author.id)))).toEqual([post.id]);
    expect(await errorCode(await savedPosts(), 401)).toBe("UNAUTHORIZED");
    // A malformed cursor, or one from someone else's list, is refused.
    expectFail(await getSavedPostsPage(viewer.id, "not-a-cursor"), "INVALID");
    expectOk(await setPostSaved(viewer.id, (await makePost(author, await makeCommunity(author))).id, true));
    for (let i = 0; i < SAVED_PAGE_SIZE; i++) {
      expectOk(await setPostSaved(author.id, (await makePost(author, await makeCommunity(author))).id, true));
    }
    const theirCursor = expectOk(await getSavedPostsPage(author.id)).nextCursor;
    expect(theirCursor).toBeTruthy();
    expectFail(await getSavedPostsPage(viewer.id, theirCursor), "INVALID");
  });

  it("leaves out removed, deleted and blocked posts, without keeping them visible", async () => {
    const { author, viewer, community, post } = await setup();
    const removed = await makePost(author, community, "Removed");
    const blockedAuthor = await makeAppUser();
    await join(blockedAuthor, community);
    const byBlocked = await makePost(blockedAuthor, community, "By someone blocked");
    for (const p of [post, removed, byBlocked]) expectOk(await setPostSaved(viewer.id, p.id, true));

    await prisma.post.update({ where: { id: removed.id }, data: { isDeleted: true } });
    expectOk(await blockUser(viewer.id, { userId: blockedAuthor.id }));
    expect(ids(expectOk(await getSavedPostsPage(viewer.id)))).toEqual([post.id]);

    expectOk(await deletePost(author.id, post.id));
    expect(ids(expectOk(await getSavedPostsPage(viewer.id)))).toEqual([]);
  });
});

describe("GET /api/v1/me/saved/comments", () => {
  it("lists saved comments with their post and author, newest saved first", async () => {
    const { author, viewer, post, token } = await setup();
    const older = await makeComment(author, post, "Older save");
    const newer = await makeComment(author, post, "Newer save");
    await json<SaveResponse>(await saveComment(older.id, true, token), 200);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await json<SaveResponse>(await saveComment(newer.id, true, token), 200);

    const page = await json<Page<SavedCommentItem>>(await savedComments(token), 200);
    expect(ids(page)).toEqual([newer.id, older.id]);
    expect(page.items[0]).toMatchObject({
      body: "Newer save",
      postId: post.id,
      postTitle: "Exam notes",
      authorUsername: author.username,
    });
    // Private: the author doesn't see the viewer's saves.
    expect(ids(expectOk(await getSavedCommentsPage(author.id)))).toEqual([]);
    expect(viewer.id).not.toBe(author.id);
  });

  it("leaves out deleted and removed comments, comments on hidden posts, and blocked authors", async () => {
    const { author, viewer, community, post } = await setup();
    const deleted = await makeComment(author, post, "Deleted");
    const removed = await makeComment(author, post, "Removed by a mod");
    const kept = await makeComment(author, post, "Kept");
    const otherPost = await makePost(author, community);
    const onDeletedPost = await makeComment(author, otherPost, "On a deleted post");
    const blockedAuthor = await makeAppUser();
    const byBlocked = await makeComment(blockedAuthor, post, "By someone blocked");
    for (const c of [deleted, removed, kept, onDeletedPost, byBlocked]) {
      await prisma.savedComment.create({ data: { userId: viewer.id, commentId: c.id } });
    }

    expectOk(await deleteComment(author.id, deleted.id));
    await prisma.comment.update({ where: { id: removed.id }, data: { isDeleted: true, removedByMod: true } });
    expectOk(await deletePost(author.id, otherPost.id));
    expectOk(await blockUser(blockedAuthor.id, { userId: viewer.id }));

    expect(ids(expectOk(await getSavedCommentsPage(viewer.id)))).toEqual([kept.id]);
  });
});
