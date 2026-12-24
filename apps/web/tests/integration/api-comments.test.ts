import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { blockUser } from "@/lib/services/blocks";
import { deleteComment, getPostComments, setCommentSaved, setCommentVote } from "@/lib/services/comments";
import { GET as listRoute, POST as createRoute } from "@/app/api/v1/posts/[id]/comments/route";
import { DELETE as deleteRoute, PATCH as editRoute } from "@/app/api/v1/comments/[id]/route";
import { PUT as voteRoute } from "@/app/api/v1/comments/[id]/vote/route";
import { PUT as saveRoute } from "@/app/api/v1/comments/[id]/save/route";
import type { SaveResponse, VoteResponse } from "@aresocial/shared/api";
import type { CommentData, CommentsPage } from "@aresocial/shared/comments";
import { COMMENT_LIMITS } from "@aresocial/shared/validations/post";
import { expectFail, expectOk, makeComment, makeCommunity, makePost } from "./factories";
import { ctx, errorCode, json, makeAppUser, patchJson, postJson, putJson, request, tokenFor } from "./api-helpers";

/** Comments over the API (#178), and the web fixes that came with them. */

async function setup() {
  const author = await makeAppUser();
  const viewer = await makeAppUser();
  const community = await makeCommunity(author);
  const post = await makePost(author, community);
  return { author, viewer, community, post, token: await tokenFor(viewer) };
}

const list = (postId: string, token?: string) => listRoute(request(`/api/v1/posts/${postId}/comments`, { token }), ctx({ id: postId }));
const create = (postId: string, body: unknown, token?: string) =>
  createRoute(postJson(`/api/v1/posts/${postId}/comments`, body, { token }), ctx({ id: postId }));
const edit = (id: string, body: unknown, token?: string) => editRoute(patchJson(`/api/v1/comments/${id}`, body, { token }), ctx({ id }));
const remove = (id: string, token?: string) => deleteRoute(request(`/api/v1/comments/${id}`, { token }, { method: "DELETE" }), ctx({ id }));
const vote = (id: string, value: unknown, token?: string) => voteRoute(putJson(`/api/v1/comments/${id}/vote`, { value }, { token }), ctx({ id }));
const save = (id: string, saved: unknown, token?: string) => saveRoute(putJson(`/api/v1/comments/${id}/save`, { saved }, { token }), ctx({ id }));

describe("GET /api/v1/posts/{id}/comments", () => {
  it("lists comments flat and oldest first, to guests too", async () => {
    const { author, viewer, post } = await setup();
    const first = await makeComment(author, post, "First");
    const reply = await makeComment(viewer, post, "Reply", first.id);
    const { items: comments } = await json<CommentsPage>(await list(post.id), 200);
    expect(comments.map((c) => [c.id, c.parentCommentId, c.body])).toEqual([
      [first.id, null, "First"],
      [reply.id, first.id, "Reply"],
    ]);
    expect(comments[0]).toMatchObject({ authorId: author.id, upvotes: 1, myVote: null });
  });

  it("sends deleted and removed comments without text, author or votes", async () => {
    const { author, viewer, post, token } = await setup();
    const deleted = await makeComment(viewer, post, "Mine");
    const removed = await makeComment(viewer, post, "Rule-breaking");
    expectOk(await deleteComment(viewer.id, deleted.id));
    await prisma.comment.update({ where: { id: removed.id }, data: { isDeleted: true, removedByMod: true } });

    for (const viewerToken of [undefined, token]) {
      const response = await list(post.id, viewerToken);
      const text = await response.clone().text();
      const { items: comments } = await json<CommentsPage>(response, 200);
      for (const c of comments) {
        expect(c).toMatchObject({ body: null, authorId: "", authorHandle: "deleted", upvotes: 0, downvotes: 0, myVote: null });
      }
      expect(comments.find((c) => c.id === removed.id)?.removedByMod).toBe(true);
      expect(text).not.toContain(viewer.id);
      expect(text).not.toContain(viewer.username!);
    }
    // The web's post page gets the same data.
    expect(expectOk(await getPostComments(post.id, author.id)).items.every((c) => c.authorId === "")).toBe(true);
  });

  it("has the post's visibility: 404 when missing or removed, 403 if you blocked the author", async () => {
    const { author, viewer, post, token } = await setup();
    expect(await errorCode(await list(crypto.randomUUID()), 404)).toBe("NOT_FOUND");
    expectOk(await blockUser(viewer.id, { userId: author.id }));
    expect(await errorCode(await list(post.id, token), 403)).toBe("FORBIDDEN");
    await prisma.post.update({ where: { id: post.id }, data: { status: "REMOVED" } });
    expect(await errorCode(await list(post.id), 404)).toBe("NOT_FOUND");
  });

  it("marks comments by someone who blocked you as unavailable, and hides those you blocked", async () => {
    const { author, viewer, post, token } = await setup();
    const blocker = await makeAppUser();
    const blocked = await makeAppUser();
    const theirs = await makeComment(blocker, post, "From a blocker");
    const hidden = await makeComment(blocked, post, "From someone I blocked");
    expectOk(await blockUser(blocker.id, { userId: viewer.id }));
    expectOk(await blockUser(viewer.id, { userId: blocked.id }));
    void author;

    const { items: comments } = await json<CommentsPage>(await list(post.id, token), 200);
    expect(comments.find((c) => c.id === theirs.id)).toMatchObject({ isUnavailable: true, body: null, authorId: "" });
    expect(comments.find((c) => c.id === hidden.id)).toMatchObject({ isHidden: true, body: "From someone I blocked" });
  });
});

describe("POST /api/v1/posts/{id}/comments", () => {
  it("adds a comment and a reply, starting with your own upvote, and notifies", async () => {
    const { author, viewer, post, token } = await setup();
    const top = await json<CommentData>(await create(post.id, { body: "  Hello  " }, token), 201);
    expect(top).toMatchObject({ body: "Hello", authorId: viewer.id, parentCommentId: null, upvotes: 1, myVote: 1 });

    const authorToken = await tokenFor(author);
    const reply = await json<CommentData>(await create(post.id, { body: "Thanks", parentCommentId: top.id }, authorToken), 201);
    expect(reply.parentCommentId).toBe(top.id);
    expect(await prisma.notification.count({ where: { userId: author.id, type: "REPLY" } })).toBe(1);
    expect(await prisma.notification.count({ where: { userId: viewer.id, type: "REPLY", commentId: reply.id } })).toBe(1);
    // The app sends the comment editor's document (#156).
    const content = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Rich", marks: [{ type: "italic" }] }] }] };
    const rich = await json<CommentData>(await create(post.id, { content }, token), 201);
    expect(rich).toMatchObject({ body: "Rich", content });
  });

  it("answers 401 to guests and 400 for empty, too long or malformed input", async () => {
    const { post, token } = await setup();
    expect(await errorCode(await create(post.id, { body: "Hi" }), 401)).toBe("UNAUTHORIZED");
    const longDoc = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x".repeat(COMMENT_LIMITS.bodyMax + 1) }] }] };
    for (const body of [
      { body: "   " },
      { body: "x".repeat(COMMENT_LIMITS.bodyMax + 1) },
      { content: longDoc },
      { content: { type: "nope" } },
      { body: 42 },
      { body: "Hi", parentCommentId: "nope" },
    ]) {
      expect(await errorCode(await create(post.id, body, token), 400)).toBe("INVALID");
    }
  });

  it.each(["BAN", "MUTE"] as const)("refuses users with an active %s, with the web's message", async (type) => {
    const { author, viewer, community, post, token } = await setup();
    await prisma.communityRestriction.create({ data: { communityId: community.id, userId: viewer.id, moderatorId: author.id, type } });
    const response = await create(post.id, { body: "Hi" }, token);
    const body = await json<{ error: { code: string; message: string } }>(response, 403);
    expect(body.error.message).toBe(type === "BAN" ? "You are banned from this community." : "You are muted in this community and can't post or comment.");
  });

  it("refuses replies where either side blocked the other, and unknown posts or parents", async () => {
    const { author, viewer, post, token } = await setup();
    const other = await makeAppUser();
    const theirs = await makeComment(other, post, "Theirs");
    expectOk(await blockUser(other.id, { userId: viewer.id }));
    expect(await errorCode(await create(post.id, { body: "Hi", parentCommentId: theirs.id }, token), 403)).toBe("FORBIDDEN");
    expectOk(await blockUser(viewer.id, { userId: author.id }));
    expect(await errorCode(await create(post.id, { body: "Hi" }, token), 403)).toBe("FORBIDDEN");
    expect(await errorCode(await create(crypto.randomUUID(), { body: "Hi" }, token), 404)).toBe("NOT_FOUND");
  });
});

describe("PATCH and DELETE /api/v1/comments/{id}", () => {
  it("edits your own comment and keeps the old text", async () => {
    const { viewer, post, token } = await setup();
    const mine = await makeComment(viewer, post, "Frist");
    expect(await json<CommentData>(await edit(mine.id, { body: "First" }, token), 200)).toMatchObject({ id: mine.id, body: "First" });
    expect(await prisma.commentEditHistory.findMany({ where: { commentId: mine.id }, select: { previousBody: true } })).toEqual([{ previousBody: "Frist" }]);
    expect(await errorCode(await edit(mine.id, { body: "" }, token), 400)).toBe("INVALID");
  });

  it("deletes your own comment", async () => {
    const { viewer, post, token } = await setup();
    const mine = await makeComment(viewer, post, "Oops");
    expect(await json(await remove(mine.id, token), 204)).toBeNull();
    expect((await prisma.comment.findUniqueOrThrow({ where: { id: mine.id } })).isDeleted).toBe(true);
    expect(await errorCode(await remove(mine.id, token), 404)).toBe("NOT_FOUND");
  });

  it("refuses other people's comments, guests and unknown ids", async () => {
    const { author, post, token } = await setup();
    const theirs = await makeComment(author, post, "Theirs");
    expect(await errorCode(await edit(theirs.id, { body: "Mine now" }, token), 403)).toBe("FORBIDDEN");
    expect(await errorCode(await remove(theirs.id, token), 403)).toBe("FORBIDDEN");
    expect(await errorCode(await remove(theirs.id), 401)).toBe("UNAUTHORIZED");
    expect(await errorCode(await remove(crypto.randomUUID(), token), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await remove("not-a-uuid", token), 404)).toBe("NOT_FOUND");
  });
});

describe("blank space (#443)", () => {
  const text = (t: string) => ({ type: "text", text: t });
  const p = (t: string) => ({ type: "paragraph", content: [text(t)] });
  const doc = (...content: object[]) => ({ type: "doc", content });
  const blank = { type: "codeBlock", attrs: { language: null }, content: [text("\n\n\n")] };
  const messy = (t: string) => doc({ type: "paragraph" }, p(`${t} `), blank, { type: "paragraph" });
  const stored = (id: string) => prisma.comment.findUniqueOrThrow({ where: { id }, select: { body: true, content: true } });

  it("is not saved with new and edited comments", async () => {
    const { post, token } = await setup();
    const made = await json<CommentData>(await create(post.id, { content: messy("hi") }, token), 201);
    expect(await stored(made.id)).toEqual({ body: "hi", content: doc(p("hi")) });
    await json<CommentData>(await edit(made.id, { content: messy("hello") }, token), 200);
    expect(await stored(made.id)).toEqual({ body: "hello", content: doc(p("hello")) });
  });

  it("is left out of comments stored before", async () => {
    const { viewer, post } = await setup();
    const old = await makeComment(viewer, post, "old");
    await prisma.comment.update({ where: { id: old.id }, data: { content: messy("old") } });
    const { items } = await json<CommentsPage>(await list(post.id), 200);
    expect(items[0].content).toEqual(doc(p("old")));
  });
});

describe("PUT /api/v1/comments/{id}/vote and /save", () => {
  it("sets votes idempotently, moving counts and the author's comment karma", async () => {
    const { author, post, token } = await setup();
    const theirs = await makeComment(author, post, "Vote on me");
    const karma = async () => (await prisma.user.findUniqueOrThrow({ where: { id: author.id } })).commentKarma;

    expect(await json<VoteResponse>(await vote(theirs.id, 1, token), 200)).toEqual({ upvotes: 2, downvotes: 0, myVote: 1 });
    expect(await json<VoteResponse>(await vote(theirs.id, 1, token), 200)).toEqual({ upvotes: 2, downvotes: 0, myVote: 1 });
    expect(await karma()).toBe(1);
    expect(await json<VoteResponse>(await vote(theirs.id, -1, token), 200)).toEqual({ upvotes: 1, downvotes: 1, myVote: -1 });
    expect(await json<VoteResponse>(await vote(theirs.id, 0, token), 200)).toEqual({ upvotes: 1, downvotes: 0, myVote: null });
    expect(await karma()).toBe(0);
    expect(await errorCode(await vote(theirs.id, 2, token), 400)).toBe("INVALID");
    expect(await errorCode(await vote(theirs.id, 1), 401)).toBe("UNAUTHORIZED");
  });

  it("saves and unsaves idempotently", async () => {
    const { author, viewer, post, token } = await setup();
    const theirs = await makeComment(author, post, "Keep this");
    expect(await json<SaveResponse>(await save(theirs.id, true, token), 200)).toEqual({ saved: true });
    expect(await json<SaveResponse>(await save(theirs.id, true, token), 200)).toEqual({ saved: true });
    expect(await prisma.savedComment.count({ where: { userId: viewer.id } })).toBe(1);
    expect((await json<CommentsPage>(await list(post.id, token), 200)).items[0].isSaved).toBe(true);
    expect(await json<SaveResponse>(await save(theirs.id, false, token), 200)).toEqual({ saved: false });
    expect(await json<SaveResponse>(await save(theirs.id, false, token), 200)).toEqual({ saved: false });
    expect(await errorCode(await save(theirs.id, "yes", token), 400)).toBe("INVALID");
  });

  it("refuses deleted comments, hidden posts and blocks either way, on the web too", async () => {
    const { author, viewer, post, token } = await setup();
    const other = await makeAppUser();
    const deleted = await makeComment(author, post, "Gone");
    expectOk(await deleteComment(author.id, deleted.id));
    const blockerComment = await makeComment(other, post, "From a blocker");
    expectOk(await blockUser(other.id, { userId: viewer.id }));

    for (const id of [deleted.id, blockerComment.id, crypto.randomUUID()]) {
      expect(await errorCode(await vote(id, 1, token), 404)).toBe("NOT_FOUND");
      expect(await errorCode(await save(id, true, token), 404)).toBe("NOT_FOUND");
    }
    expectFail(await setCommentVote(viewer.id, blockerComment.id, 1), "NOT_FOUND");
    expectFail(await setCommentSaved(viewer.id, blockerComment.id, true), "NOT_FOUND");

    const live = await makeComment(author, post, "On a removed post");
    await prisma.post.update({ where: { id: post.id }, data: { status: "REMOVED" } });
    expect(await errorCode(await vote(live.id, 1, token), 404)).toBe("NOT_FOUND");
    expectFail(await setCommentVote(viewer.id, live.id, 1), "NOT_FOUND");
  });
});
