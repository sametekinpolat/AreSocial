import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  createPost,
  deletePost,
  getCommunityPosts,
  getHomeFeed,
  getPost,
  updatePost,
  votePost,
} from "@/lib/services/posts";
import { POST_LIMITS } from "@/lib/validations/post";
import { expectFail, expectOk, join, makeCommunity, makePost, makeUser } from "./factories";

describe("createPost", () => {
  it("publishes a post with the author's self-vote, which earns no karma", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);

    const { postId } = expectOk(await createPost(owner.id, { title: "Hello", body: "World", communityId: community.id }));

    const post = await prisma.post.findUniqueOrThrow({ where: { id: postId } });
    expect(post).toMatchObject({ title: "Hello", body: "World", status: "PUBLISHED", upvotes: 1, downvotes: 0 });
    expect(await prisma.postVote.findMany({ where: { postId } })).toEqual([
      expect.objectContaining({ userId: owner.id, voteValue: 1 }),
    ]);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: owner.id } })).postKarma).toBe(0);
  });

  it("only lets members post into a community", async () => {
    const community = await makeCommunity(await makeUser());
    const outsider = await makeUser();

    expectFail(await createPost(outsider.id, { title: "Hello", body: "", communityId: community.id }), "FORBIDDEN");
    expect(await prisma.post.count()).toBe(0);
  });

  it("blocks banned members until the ban expires", async () => {
    const owner = await makeUser();
    const member = await makeUser();
    const community = await makeCommunity(owner);
    await join(member, community);

    const ban = await prisma.communityRestriction.create({
      data: { communityId: community.id, userId: member.id, moderatorId: owner.id, type: "BAN" },
    });
    expectFail(await createPost(member.id, { title: "Hello", body: "", communityId: community.id }), "FORBIDDEN");

    await prisma.communityRestriction.update({ where: { id: ban.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expectOk(await createPost(member.id, { title: "Hello", body: "", communityId: community.id }));
  });

  it("validates the title against POST_LIMITS", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    const title = "x".repeat(POST_LIMITS.titleMin - 1);

    expectFail(await createPost(owner.id, { title, body: "", communityId: community.id }), "INVALID");
  });

  it("falls back to the oldest community and joins the author to it", async () => {
    const owner = await makeUser();
    const oldest = await makeCommunity(owner);
    await makeCommunity(owner);
    const author = await makeUser();

    const { postId } = expectOk(await createPost(author.id, { title: "No community picked", body: "" }));

    expect((await prisma.post.findUniqueOrThrow({ where: { id: postId } })).communityId).toBe(oldest.id);
    expect(await prisma.communityMember.count({ where: { userId: author.id, communityId: oldest.id } })).toBe(1);
  });
});

describe("updatePost / deletePost", () => {
  it("lets only the author edit", async () => {
    const owner = await makeUser();
    const post = await makePost(owner, await makeCommunity(owner));
    const other = await makeUser();

    expectFail(await updatePost(other.id, post.id, { title: "Hijacked", body: "" }), "FORBIDDEN");
    expectOk(await updatePost(owner.id, post.id, { title: "Edited", body: "" }));

    expect(await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).toMatchObject({ title: "Edited", body: null });
  });

  it("soft-deletes the post and hides it from feeds", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    const post = await makePost(owner, community);

    expectFail(await deletePost((await makeUser()).id, post.id), "FORBIDDEN");
    expectOk(await deletePost(owner.id, post.id));

    expect(await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).toMatchObject({
      isDeleted: true,
      status: "REMOVED",
    });
    expect(await getPost(post.id, owner.id)).toBeNull();
    expect(await getHomeFeed(owner.id)).toEqual([]);
    expectFail(await updatePost(owner.id, post.id, { title: "Back again", body: "" }), "NOT_FOUND");
    expectFail(await deletePost(owner.id, post.id), "NOT_FOUND");
  });
});

describe("votePost", () => {
  async function setup() {
    const author = await makeUser();
    const voter = await makeUser();
    const post = await makePost(author, await makeCommunity(author));
    const state = async () => {
      const [p, a, vote] = await Promise.all([
        prisma.post.findUniqueOrThrow({ where: { id: post.id } }),
        prisma.user.findUniqueOrThrow({ where: { id: author.id } }),
        prisma.postVote.findUnique({ where: { userId_postId: { userId: voter.id, postId: post.id } } }),
      ]);
      return { up: p.upvotes, down: p.downvotes, karma: a.postKarma, vote: vote?.voteValue ?? null };
    };
    return { author, voter, post, state };
  }

  it("creates, toggles off and flips votes, keeping counters and karma in step", async () => {
    const { voter, post, state } = await setup();

    expectOk(await votePost(voter.id, post.id, 1));
    expect(await state()).toEqual({ up: 2, down: 0, karma: 1, vote: 1 });

    expectOk(await votePost(voter.id, post.id, 1));
    expect(await state()).toEqual({ up: 1, down: 0, karma: 0, vote: null });

    expectOk(await votePost(voter.id, post.id, -1));
    expect(await state()).toEqual({ up: 1, down: 1, karma: -1, vote: -1 });

    expectOk(await votePost(voter.id, post.id, 1));
    expect(await state()).toEqual({ up: 2, down: 0, karma: 1, vote: 1 });
  });

  it("never changes karma for the author's own votes", async () => {
    const { author, post } = await setup();

    expectOk(await votePost(author.id, post.id, -1));
    expectOk(await votePost(author.id, post.id, 1));

    expect((await prisma.user.findUniqueOrThrow({ where: { id: author.id } })).postKarma).toBe(0);
  });

  it("shows the viewer's own vote on post cards", async () => {
    const { voter, post } = await setup();
    await votePost(voter.id, post.id, -1);

    expect((await getPost(post.id, voter.id))?.myVote).toBe(-1);
    expect((await getPost(post.id, null))?.myVote).toBeNull();
  });

  it("refuses votes on removed posts", async () => {
    const { author, voter, post } = await setup();
    await deletePost(author.id, post.id);

    expectFail(await votePost(voter.id, post.id, 1), "NOT_FOUND");
  });
});

describe("feeds", () => {
  it("sorts community posts with pinned posts first", async () => {
    const owner = await makeUser();
    const voter = await makeUser();
    const community = await makeCommunity(owner);
    const first = await makePost(owner, community, "First");
    const popular = await makePost(owner, community, "Popular");
    const pinned = await makePost(owner, community, "Pinned");
    await votePost(voter.id, popular.id, 1);
    await votePost(voter.id, first.id, -1);
    await prisma.post.update({ where: { id: pinned.id }, data: { isPinned: true } });

    const titles = async (sort: "new" | "top" | "controversial") =>
      (await getCommunityPosts(community.id, sort, null)).map((p) => p.title);

    expect(await titles("new")).toEqual(["Pinned", "Popular", "First"]);
    expect((await titles("top")).slice(0, 2)).toEqual(["Pinned", "Popular"]);
    expect((await titles("controversial")).slice(0, 2)).toEqual(["Pinned", "First"]);
  });

  it("counts only live comments on post cards", async () => {
    const owner = await makeUser();
    const post = await makePost(owner, await makeCommunity(owner));
    await prisma.comment.createMany({
      data: [
        { postId: post.id, userId: owner.id, body: "live" },
        { postId: post.id, userId: owner.id, body: "gone", isDeleted: true },
      ],
    });

    expect((await getPost(post.id, null))?.commentCount).toBe(1);
  });
});
