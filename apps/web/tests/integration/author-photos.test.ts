import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { blockUser } from "@/lib/services/blocks";
import { setCommentSaved } from "@/lib/services/comments";
import { GET as postRoute } from "@/app/api/v1/posts/[id]/route";
import { GET as commentsRoute } from "@/app/api/v1/posts/[id]/comments/route";
import { GET as profileCommentsRoute } from "@/app/api/v1/users/[username]/comments/route";
import { GET as savedCommentsRoute } from "@/app/api/v1/me/saved/comments/route";
import type { Page, ProfileComment, SavedCommentItem } from "@aresocial/shared/api";
import type { CommentsPage } from "@aresocial/shared/comments";
import type { FeedPostData } from "@aresocial/shared/posts";
import { expectOk, join, makeComment, makeCommunity, makePost } from "./factories";
import { ctx, json, makeAppUser, request, tokenFor } from "./api-helpers";

/** Author profile photos on posts and comments (#265). */

const PHOTO = "https://media.example.test/avatars/author-1.webp";
const NEW_PHOTO = "https://media.example.test/avatars/author-2.webp";

async function scene() {
  const author = await makeAppUser();
  await prisma.user.update({ where: { id: author.id }, data: { image: PHOTO } });
  const viewer = await makeAppUser();
  const community = await makeCommunity(author);
  await join(viewer, community);
  const post = await makePost(author, community);
  const comment = await makeComment(author, post, "With a photo");
  expectOk(await setCommentSaved(viewer.id, comment.id, true));
  return { author, viewer, post, comment, token: await tokenFor(viewer) };
}

const getPost = (id: string, token?: string) => postRoute(request(`/api/v1/posts/${id}`, { token }), ctx({ id }));
const getComments = (postId: string, token?: string) =>
  commentsRoute(request(`/api/v1/posts/${postId}/comments`, { token }), ctx({ id: postId }));
const getProfileComments = (username: string) =>
  profileCommentsRoute(request(`/api/v1/users/${username}/comments`), ctx({ username }));
const getSavedComments = (token: string) => savedCommentsRoute(request("/api/v1/me/saved/comments", { token }), ctx());

async function images(postId: string, commentId: string, token: string) {
  const post = await json<FeedPostData>(await getPost(postId, token), 200);
  const comments = await json<CommentsPage>(await getComments(postId, token), 200);
  const saved = await json<Page<SavedCommentItem>>(await getSavedComments(token), 200);
  return {
    post: post.authorImage,
    comment: comments.items.find((c) => c.id === commentId)?.authorImage,
    saved: saved.items.find((c) => c.id === commentId)?.authorImage,
  };
}

describe("authorImage", () => {
  it("comes with posts, comments, profile comments and saved comments", async () => {
    const { author, post, comment, token } = await scene();
    expect(await images(post.id, comment.id, token)).toEqual({ post: PHOTO, comment: PHOTO, saved: PHOTO });
    const profile = await json<Page<ProfileComment>>(await getProfileComments(author.username!), 200);
    expect(profile.items.map((c) => c.authorImage)).toEqual([PHOTO]);
  });

  it("follows a new photo on old posts and comments, and is null without one", async () => {
    const { author, post, comment, token } = await scene();
    await prisma.user.update({ where: { id: author.id }, data: { image: NEW_PHOTO } });
    expect(await images(post.id, comment.id, token)).toEqual({ post: NEW_PHOTO, comment: NEW_PHOTO, saved: NEW_PHOTO });
    await prisma.user.update({ where: { id: author.id }, data: { image: null } });
    expect(await images(post.id, comment.id, token)).toEqual({ post: null, comment: null, saved: null });
  });

  it("is never sent for an author waiting for deletion", async () => {
    const { author, post, comment, token } = await scene();
    await prisma.user.update({
      where: { id: author.id },
      data: { deletionScheduledAt: new Date(Date.now() + 30 * 86_400_000), deletionRemovesContent: false },
    });
    expect(await images(post.id, comment.id, token)).toEqual({ post: null, comment: null, saved: null });
  });

  it("is never sent on a comment by someone who blocked the viewer", async () => {
    const { author, viewer } = await scene();
    // A post by someone else, so the viewer can still open the thread.
    const other = await makeAppUser();
    const community = await makeCommunity(other);
    const otherPost = await makePost(other, community);
    const blocked = await makeComment(author, otherPost, "Hidden from the viewer");
    expectOk(await blockUser(author.id, { userId: viewer.id }));
    const response = await getComments(otherPost.id, await tokenFor(viewer));
    const text = await response.clone().text();
    const { items } = await json<CommentsPage>(response, 200);
    expect(items.find((c) => c.id === blocked.id)).toMatchObject({ isUnavailable: true, authorImage: null });
    expect(text).not.toContain(PHOTO);
  });
});
