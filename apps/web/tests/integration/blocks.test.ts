import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { blockUser, hasBlocked, isBlockedBetween, isBlockedBy, listBlockedUsers, unblockUser } from "@/lib/services/blocks";
import { createComment, getPostComments } from "@/lib/services/comments";
import { countUnreadNotifications, listNotifications } from "@/lib/services/notifications";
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
    expect(await hasBlocked(troll.id, viewer.id)).toBe(false);
    expect(await isBlockedBy(troll.id, viewer.id)).toBe(true);
    expect(await isBlockedBy(viewer.id, troll.id)).toBe(false);
    expect(await isBlockedBetween(viewer.id, troll.id)).toBe(true);
    expect(await isBlockedBetween(troll.id, viewer.id)).toBe(true);

    expectOk(await unblockUser(viewer.id, { userId: troll.id }));
    expectOk(await unblockUser(viewer.id, { userId: troll.id }));
    expect(await hasBlocked(viewer.id, troll.id)).toBe(false);
    expect(await isBlockedBetween(troll.id, viewer.id)).toBe(false);
  });

  it("refuses yourself, unknown users and bad ids", async () => {
    const viewer = await makeUser();
    expectFail(await block(viewer, viewer), "INVALID");
    expectFail(await block(viewer, { id: crypto.randomUUID() }), "NOT_FOUND");
    expectFail(await blockUser(viewer.id, { userId: "not-a-uuid" }), "INVALID");
    expectFail(await unblockUser(viewer.id, { userId: 42 }), "INVALID");
    expect(await prisma.userBlock.count()).toBe(0);
    expect(await hasBlocked(null, viewer.id)).toBe(false);
    expect(await isBlockedBy(null, viewer.id)).toBe(false);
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

    // Guests and everyone else still see it.
    const other = await makeUser();
    expect(titles(await getHomeFeed(null))).toContain("Troll's post");
    expect(titles(await getHomeFeed(other.id))).toHaveLength(2);
    expect(await getPost(trollPost.id, other.id)).not.toBeNull();
    expect(await getBlockedPostAuthor(trollPost.id, other.id)).toBeNull();
    expect(await getBlockedPostAuthor(trollPost.id, null)).toBeNull();

    expectOk(await unblockUser(viewer.id, { userId: troll.id }));
    expect(titles(await getHomeFeed(viewer.id))).toHaveLength(2);
    expect(titles(await getHomeFeed(troll.id))).toHaveLength(2);
    expect(await getPost(trollPost.id, viewer.id)).not.toBeNull();
    expect(await getBlockedPostAuthor(trollPost.id, viewer.id)).toBeNull();
  });

  it("hides their comments", async () => {
    const { viewer, troll, ownPost } = await setup();
    await makeComment(troll, ownPost, "rude");
    await block(viewer, troll);

    const [comment] = expectOk(await getPostComments(ownPost.id, viewer.id)).items;
    expect(comment).toMatchObject({ isHidden: true, isUnavailable: false, body: "rude" });
    expect(expectOk(await getPostComments(ownPost.id, null)).items[0].isHidden).toBe(false);
  });

  it("hides the blocker's posts, comments and profile from the blocked user too", async () => {
    const { viewer, troll, community, ownPost } = await setup();
    const thirdParty = await makeUser();
    await join(thirdParty, community);
    const elsewhere = await makePost(thirdParty, community, "Someone else's post");
    await makeComment(viewer, elsewhere, "a comment by the blocker");
    await block(viewer, troll);

    const titles = (posts: { title: string }[]) => posts.map((p) => p.title);
    expect(titles(await getHomeFeed(troll.id))).not.toContain("Viewer's post");
    expect(titles(await getCommunityPosts(community.id, "new", troll.id))).not.toContain("Viewer's post");
    expect(await getPost(ownPost.id, troll.id)).toBeNull();
    // Only the blocker is offered to unblock.
    expect(await getBlockedPostAuthor(ownPost.id, troll.id)).toBeNull();

    // The blocker's comment is sent without its text, author or votes.
    const [comment] = expectOk(await getPostComments(elsewhere.id, troll.id)).items;
    expect(comment).toMatchObject({
      isUnavailable: true,
      isHidden: false,
      body: null,
      authorId: "",
      authorHandle: "unavailable",
      upvotes: 0,
    });
    expect(expectOk(await getPostComments(elsewhere.id, thirdParty.id)).items[0].isUnavailable).toBe(false);
  });

  it("stops comments and replies between them, both ways", async () => {
    const { viewer, troll, ownPost, trollPost } = await setup();
    const trollComment = await makeComment(troll, ownPost, "before the block");
    const viewerComment = await makeComment(viewer, trollPost, "before the block");
    await block(viewer, troll);

    // On each other's posts.
    expectFail(await createComment(troll.id, { postId: ownPost.id, body: "hi" }), "FORBIDDEN");
    expectFail(await createComment(viewer.id, { postId: trollPost.id, body: "hi" }), "FORBIDDEN");

    // Replies to each other's comments, even on someone else's post.
    const thirdParty = await makeUser();
    const community = await prisma.community.findUniqueOrThrow({ where: { name: "commons" } });
    await join(thirdParty, community);
    const neutral = await makePost(thirdParty, community, "Neutral");
    const viewerOnNeutral = await makeComment(viewer, neutral, "by the blocker");
    const trollOnNeutral = await makeComment(troll, neutral, "by the blocked");
    expectFail(
      await createComment(troll.id, { postId: neutral.id, body: "hi", parentCommentId: viewerOnNeutral.id }),
      "FORBIDDEN"
    );
    expectFail(
      await createComment(viewer.id, { postId: neutral.id, body: "hi", parentCommentId: trollOnNeutral.id }),
      "FORBIDDEN"
    );

    // Others are unaffected, and so is everything after unblocking.
    expectOk(await createComment(thirdParty.id, { postId: ownPost.id, body: "hi", parentCommentId: trollComment.id }));
    expectOk(await unblockUser(viewer.id, { userId: troll.id }));
    expectOk(await createComment(troll.id, { postId: ownPost.id, body: "hi" }));
    expectOk(await createComment(viewer.id, { postId: trollPost.id, body: "hi", parentCommentId: viewerComment.id }));
  });

  it("hides notifications between them until unblocked", async () => {
    const { viewer, troll, ownPost, trollPost } = await setup();
    const thirdParty = await makeUser();
    await makeComment(troll, ownPost, "reply to the blocker"); // notifies viewer
    await makeComment(viewer, trollPost, "reply to the troll"); // notifies troll
    const community = await prisma.community.findUniqueOrThrow({ where: { name: "commons" } });
    await join(thirdParty, community);
    await makeComment(thirdParty, ownPost, "an unrelated reply"); // notifies viewer
    expect(await listNotifications(viewer.id)).toHaveLength(2);
    expect(await countUnreadNotifications(troll.id)).toBe(1);

    await block(viewer, troll);
    const viewerSees = await listNotifications(viewer.id);
    expect(viewerSees.map((n) => n.actorHandle)).toEqual([thirdParty.username]);
    expect(await countUnreadNotifications(viewer.id)).toBe(1);
    expect(await listNotifications(troll.id)).toEqual([]);
    expect(await countUnreadNotifications(troll.id)).toBe(0);

    await unblockUser(viewer.id, { userId: troll.id });
    expect(await listNotifications(viewer.id)).toHaveLength(2);
    expect(await countUnreadNotifications(troll.id)).toBe(1);
  });

  it("shows their profile without posts or comments", async () => {
    const { viewer, troll, trollPost } = await setup();
    await makeComment(troll, trollPost, "rude");
    await block(viewer, troll);

    const profile = await getUserProfile((await findProfileUser("troll"))!, viewer.id);
    expect(profile.viewerHasBlocked).toBe(true);
    expect(profile.posts).toEqual({ items: [], nextCursor: null });
    expect(profile.comments).toEqual({ items: [], nextCursor: null });

    // The page shows the troll "account unavailable" for the viewer's profile.
    expect(await isBlockedBy(troll.id, viewer.id)).toBe(true);

    const asGuest = await getUserProfile((await findProfileUser("troll"))!, null);
    expect(asGuest.viewerHasBlocked).toBe(false);
    expect(asGuest.posts.items).toHaveLength(1);
    expect(asGuest.comments.items).toHaveLength(1);
  });
});
