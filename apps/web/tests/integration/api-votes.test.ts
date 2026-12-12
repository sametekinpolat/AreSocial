import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { blockUser } from "@/lib/services/blocks";
import { PUT as voteRoute } from "@/app/api/v1/posts/[id]/vote/route";
import { GET as getPostRoute } from "@/app/api/v1/posts/[id]/route";
import type { VoteResponse } from "@aresocial/shared/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import { expectOk, makeCommunity, makePost } from "./factories";
import { ctx, errorCode, json, makeAppUser, putJson, request, tokenFor } from "./api-helpers";

/**
 * `PUT /api/v1/posts/{id}/vote` (#176): set, never toggle. New posts start
 * with the author's own upvote, so counts begin at 1 up.
 */

const vote = (id: string, value: unknown, token?: string) =>
  voteRoute(putJson(`/api/v1/posts/${id}/vote`, { value }, { token }), ctx({ id }));

async function setup() {
  const author = await makeAppUser();
  const voter = await makeAppUser();
  const post = await makePost(author, await makeCommunity(author));
  return { author, voter, post, token: await tokenFor(voter) };
}

const karmaOf = async (id: string) => (await prisma.user.findUniqueOrThrow({ where: { id }, select: { postKarma: true } })).postKarma;

describe("PUT /api/v1/posts/{id}/vote", () => {
  it("sets, switches and removes a vote, moving counts and the author's karma", async () => {
    const { author, post, token } = await setup();

    expect(await json<VoteResponse>(await vote(post.id, 1, token), 200)).toEqual({ upvotes: 2, downvotes: 0, myVote: 1 });
    expect(await karmaOf(author.id)).toBe(1);

    expect(await json<VoteResponse>(await vote(post.id, -1, token), 200)).toEqual({ upvotes: 1, downvotes: 1, myVote: -1 });
    expect(await karmaOf(author.id)).toBe(-1);

    expect(await json<VoteResponse>(await vote(post.id, 0, token), 200)).toEqual({ upvotes: 1, downvotes: 0, myVote: null });
    expect(await karmaOf(author.id)).toBe(0);
    expect(await prisma.postVote.count({ where: { postId: post.id, userId: { not: author.id } } })).toBe(0);
  });

  it("is idempotent: the same request twice counts once", async () => {
    const { author, post, token } = await setup();
    await vote(post.id, 1, token);
    expect(await json<VoteResponse>(await vote(post.id, 1, token), 200)).toEqual({ upvotes: 2, downvotes: 0, myVote: 1 });
    expect(await karmaOf(author.id)).toBe(1);

    expect(await json<VoteResponse>(await vote(post.id, 0, token), 200)).toMatchObject({ upvotes: 1 });
    expect(await json<VoteResponse>(await vote(post.id, 0, token), 200)).toEqual({ upvotes: 1, downvotes: 0, myVote: null });
  });

  it("counts once when the same vote arrives twice at the same time", async () => {
    const { author, post, token } = await setup();
    const responses = await Promise.all([vote(post.id, 1, token), vote(post.id, 1, token), vote(post.id, 1, token)]);
    for (const response of responses) await json<VoteResponse>(response, 200);
    const row = await prisma.post.findUniqueOrThrow({ where: { id: post.id }, select: { upvotes: true } });
    expect(row.upvotes).toBe(2);
    expect(await karmaOf(author.id)).toBe(1);
  });

  it("shows the vote when the post is read back", async () => {
    const { post, token } = await setup();
    await vote(post.id, -1, token);
    const read = await json<FeedPostData>(await getPostRoute(request(`/api/v1/posts/${post.id}`, { token }), ctx({ id: post.id })), 200);
    expect(read).toMatchObject({ myVote: -1, downvotes: 1 });
  });

  it("never changes karma for a vote on your own post", async () => {
    const { author, post } = await setup();
    const token = await tokenFor(author);
    expect(await json<VoteResponse>(await vote(post.id, -1, token), 200)).toEqual({ upvotes: 0, downvotes: 1, myVote: -1 });
    expect(await json<VoteResponse>(await vote(post.id, 0, token), 200)).toEqual({ upvotes: 0, downvotes: 0, myVote: null });
    expect(await karmaOf(author.id)).toBe(0);
  });

  it("answers 401 to guests", async () => {
    const { post } = await setup();
    expect(await errorCode(await vote(post.id, 1), 401)).toBe("UNAUTHORIZED");
  });

  it("answers 400 for anything but 1, -1 or 0", async () => {
    const { post, token } = await setup();
    for (const value of [2, "1", null, true, 0.5]) {
      expect(await errorCode(await vote(post.id, value, token), 400)).toBe("INVALID");
    }
  });

  it("answers 404 for missing, removed, deleted or impossible posts", async () => {
    const { post, token } = await setup();
    await prisma.post.update({ where: { id: post.id }, data: { status: "REMOVED" } });
    expect(await errorCode(await vote(post.id, 1, token), 404)).toBe("NOT_FOUND");
    await prisma.post.update({ where: { id: post.id }, data: { status: "PUBLISHED", isDeleted: true } });
    expect(await errorCode(await vote(post.id, 1, token), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await vote(crypto.randomUUID(), 1, token), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await vote("not-a-uuid", 1, token), 404)).toBe("NOT_FOUND");
  });

  it("answers 403 when the voter blocked the author, and 404 when the author blocked the voter", async () => {
    const { author, voter, post, token } = await setup();
    expectOk(await blockUser(voter.id, { userId: author.id }));
    expect(await errorCode(await vote(post.id, 1, token), 403)).toBe("FORBIDDEN");

    await prisma.userBlock.deleteMany({ where: { blockerId: voter.id } });
    expectOk(await blockUser(author.id, { userId: voter.id }));
    expect(await errorCode(await vote(post.id, 1, token), 404)).toBe("NOT_FOUND");
    expect(await prisma.postVote.count({ where: { postId: post.id, userId: voter.id } })).toBe(0);
  });
});
