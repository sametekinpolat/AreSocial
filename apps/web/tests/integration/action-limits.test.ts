import { beforeEach, describe, expect, it, vi } from "vitest";
import { voteCommentAction } from "@/actions/comments";
import { votePostAction } from "@/actions/posts";
import { POST as createCommunityRoute } from "@/app/api/v1/communities/route";
import { PUT as votePostRoute } from "@/app/api/v1/posts/[id]/vote/route";
import { limitAction } from "@/lib/action-limits";
import { prisma } from "@/lib/prisma";
import { actionRateLimits, type ActionLimit } from "@/lib/rate-limit";
import { ctx, errorCode, json, makeAppUser, postJson, putJson, tokenFor } from "./api-helpers";
import { makeComment, makeCommunity, makePost, makeUser } from "./factories";

/** Per-user limits on writing actions (#200). */

const browser = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock("@/auth", () => ({ auth: async () => (browser.userId ? { user: { id: browser.userId } } : null) }));

beforeEach(() => {
  browser.userId = null;
});

const SIZES: Record<ActionLimit, { points: number; duration: number }> = {
  post: { points: 10, duration: 600 },
  postEdit: { points: 30, duration: 600 },
  comment: { points: 30, duration: 300 },
  vote: { points: 120, duration: 60 },
  save: { points: 120, duration: 60 },
  community: { points: 3, duration: 86_400 },
  invite: { points: 20, duration: 3600 },
  membership: { points: 30, duration: 600 },
  event: { points: 10, duration: 3600 },
  rsvp: { points: 60, duration: 600 },
  block: { points: 30, duration: 600 },
  message: { points: 30, duration: 60 },
  session: { points: 20, duration: 600 },
};

describe("limitAction", () => {
  it("has the agreed sizes", () => {
    for (const [kind, size] of Object.entries(SIZES)) {
      const limiter = actionRateLimits[kind as ActionLimit];
      expect({ points: limiter.points, duration: limiter.duration }, kind).toEqual(size);
    }
  });

  it("allows `points` actions, then refuses with RATE_LIMITED, per user and per kind", async () => {
    const user = await makeUser();
    for (let i = 0; i < 10; i++) expect(await limitAction("post", user.id)).toBeNull();
    expect(await limitAction("post", user.id)).toMatchObject({ ok: false, code: "RATE_LIMITED" });

    // Other kinds and other users have their own budgets.
    expect(await limitAction("comment", user.id)).toBeNull();
    expect(await limitAction("post", (await makeUser()).id)).toBeNull();
  });
});

describe("POST /api/v1/communities limit", () => {
  it("refuses a fourth community in a day, sharing the budget with the website", async () => {
    const user = await makeAppUser();
    const token = await tokenFor(user);
    const create = (name: string) => createCommunityRoute(postJson("/api/v1/communities", { name }, { token }), ctx());

    // One created on the website (its server action spends the same budget).
    expect(await limitAction("community", user.id)).toBeNull();
    await json(await create(`Limit_A_${Date.now() % 1e6}`), 201);
    await json(await create(`Limit_B_${Date.now() % 1e6}`), 201);
    expect(await errorCode(await create(`Limit_C_${Date.now() % 1e6}`), 429)).toBe("RATE_LIMITED");
  });
});

describe("web vote limit (#466)", () => {
  const TOO_FAST = { error: "You're voting too fast. Please slow down." };

  async function setup() {
    const author = await makeUser();
    const voter = await makeAppUser();
    const post = await makePost(author, await makeCommunity(author));
    const comment = await makeComment(author, post);
    const token = await tokenFor(voter);
    browser.userId = voter.id;
    return { voter, post, comment, token };
  }

  const spendVotes = (userId: string, count: number) =>
    Promise.all(Array.from({ length: count }, () => limitAction("vote", userId)));

  it("refuses a post vote over the limit and stores nothing", async () => {
    const { voter, post } = await setup();
    await spendVotes(voter.id, SIZES.vote.points);

    expect(await votePostAction(post.id, 1)).toEqual(TOO_FAST);
    expect(await prisma.postVote.count({ where: { userId: voter.id } })).toBe(0);
    expect(await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).toMatchObject({ upvotes: post.upvotes, downvotes: post.downvotes });
  });

  it("refuses a comment vote over the limit and stores nothing", async () => {
    const { voter, comment } = await setup();
    await spendVotes(voter.id, SIZES.vote.points);

    expect(await voteCommentAction(comment.id, 1)).toEqual(TOO_FAST);
    expect(await prisma.commentVote.count({ where: { userId: voter.id } })).toBe(0);
    expect(await prisma.comment.findUniqueOrThrow({ where: { id: comment.id } })).toMatchObject({
      upvotes: comment.upvotes,
      downvotes: comment.downvotes,
    });
  });

  it("counts web votes on posts and comments towards the app's limit", async () => {
    const { voter, post, comment, token } = await setup();
    await spendVotes(voter.id, SIZES.vote.points - 2);

    // The last two votes of the minute, both on the website.
    expect(await votePostAction(post.id, 1)).toMatchObject({ myVote: 1 });
    expect(await voteCommentAction(comment.id, 1)).toMatchObject({ myVote: 1 });

    const response = await votePostRoute(putJson(`/api/v1/posts/${post.id}/vote`, { value: -1 }, { token }), ctx({ id: post.id }));
    expect(await errorCode(response, 429)).toBe("RATE_LIMITED");
  });
});
