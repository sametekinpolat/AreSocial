import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { blockUser, hasBlocked, listBlockedUsers, unblockUser } from "@/lib/services/blocks";
import { getPostComments } from "@/lib/services/comments";
import { getBlockedPostAuthor, getCommunityPosts, getHomeFeed, getPost } from "@/lib/services/posts";
import { findProfileUser, getUserProfile } from "@/lib/services/users";
import { expectFail, expectOk, join, makeComment, makeCommunity, makePost, makeUser } from "./factories";

const block = (blocker: { id: string }, target: { id: string }) => blockUser(blocker.id, { userId: target.id });

/** A viewer, a user they may block, and a post by each in a shared community. */
async function setup() {
  const viewer = await makeUser({ username: "viewer" });
  const troll = await makeUser({ username: "troll" });
  const community = await makeCommunity(viewer, "commons");
  await join(troll, community);
  const ownPost = await makePost(viewer, community, "Viewer's post");
  const trollPost = await makePost(troll, community, "Troll's post");
  return { viewer, troll, community, ownPost, trollPost };
}

describe("blockUser and unblockUser", () => {
  it("blocks once, however often it's asked, and unblocks", async () => {
    const { viewer, troll } = await setup();

    expectOk(await block(viewer, troll));
    expectOk(await block(viewer, troll));
    expect(await prisma.userBlock.count()).toBe(1);
    expect(await hasBlocked(viewer.id, troll.id)).toBe(true);
    // One way only.
    expect(await hasBlocked(troll.id, viewer.id)).toBe(false);

    expectOk(await unblockUser(viewer.id, { userId: troll.id }));
    expectOk(await unblockUser(viewer.id, { userId: troll.id }));
    expect(await hasBlocked(viewer.id, troll.id)).toBe(false);
  });

  it("refuses yourself, unknown users and bad ids", async () => {
    const viewer = await makeUser();
    expectFail(await block(viewer, viewer), "INVALID");
    expectFail(await block(viewer, { id: crypto.randomUUID() }), "NOT_FOUND");
    expectFail(await blockUser(viewer.id, { userId: "not-a-uuid" }), "INVALID");
    expectFail(await unblockUser(viewer.id, { userId: 42 }), "INVALID");
    expect(await prisma.userBlock.count()).toBe(0);
    expect(await hasBlocked(null, viewer.id)).toBe(false);
  });

  it("lists blocked users newest first", async () => {
    const viewer = await makeUser();
    const first = await makeUser({ username: "first" });
    const second = await makeUser({ username: "second" });
    await block(viewer, first);
    await block(viewer, second);
    await prisma.userBlock.update({
      where: { blockerId_blockedId: { blockerId: viewer.id, blockedId: first.id } },
      data: { createdAt: new Date(Date.now() - 60_000) },
    });

    const list = await listBlockedUsers(viewer.id);
    expect(list.map((u) => u.username)).toEqual(["second", "first"]);
    expect(list[0]).toMatchObject({ id: second.id, handle: "second", blockedAt: expect.any(String) });
    expect(await listBlockedUsers(first.id)).toEqual([]);
  });
});

describe("hiding blocked users' content", () => {
  it("hides their posts from feeds, community pages and post pages, until unblocked", async () => {
    const { viewer, troll, community, trollPost } = await setup();
    await block(viewer, troll);

    const titles = (posts: { title: string }[]) => posts.map((p) => p.title);
    expect(titles(await getHomeFeed(viewer.id))).toEqual(["Viewer's post"]);
    expect(titles(await getCommunityPosts(community.id, "new", viewer.id))).toEqual(["Viewer's post"]);
    expect(await getPost(trollPost.id, viewer.id)).toBeNull();
    expect(await getBlockedPostAuthor(trollPost.id, viewer.id)).toEqual({ id: troll.id, handle: "troll" });

    // Guests, the blocked user and everyone else still see it.
    const other = await makeUser();
    expect(titles(await getHomeFeed(null))).toContain("Troll's post");
    expect(titles(await getHomeFeed(troll.id))).toHaveLength(2);
    expect(await getPost(trollPost.id, other.id)).not.toBeNull();
    expect(await getBlockedPostAuthor(trollPost.id, other.id)).toBeNull();
    expect(await getBlockedPostAuthor(trollPost.id, null)).toBeNull();

    expectOk(await unblockUser(viewer.id, { userId: troll.id }));
    expect(titles(await getHomeFeed(viewer.id))).toHaveLength(2);
    expect(await getPost(trollPost.id, viewer.id)).not.toBeNull();
    expect(await getBlockedPostAuthor(trollPost.id, viewer.id)).toBeNull();
  });

  it("hides their comments", async () => {
    const { viewer, troll, ownPost } = await setup();
    await makeComment(troll, ownPost, "rude");
    await block(viewer, troll);

    const [comment] = await getPostComments(ownPost.id, viewer.id);
    expect(comment.isHidden).toBe(true);
    expect((await getPostComments(ownPost.id, null))[0].isHidden).toBe(false);
  });

  it("shows their profile without posts or comments", async () => {
    const { viewer, troll, trollPost } = await setup();
    await makeComment(troll, trollPost, "rude");
    await block(viewer, troll);

    const profile = await getUserProfile((await findProfileUser("troll"))!, viewer.id);
    expect(profile.viewerHasBlocked).toBe(true);
    expect(profile.posts).toEqual([]);
    expect(profile.comments).toEqual([]);

    const asGuest = await getUserProfile((await findProfileUser("troll"))!, null);
    expect(asGuest.viewerHasBlocked).toBe(false);
    expect(asGuest.posts).toHaveLength(1);
    expect(asGuest.comments).toHaveLength(1);
  });
});
