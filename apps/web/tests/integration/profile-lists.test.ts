import { describe, expect, it, vi } from "vitest";
import { loadProfileCommentsAction, loadProfilePostsAction } from "@/actions/feed";
import { prisma } from "@/lib/prisma";
import { blockUser } from "@/lib/services/blocks";
import { FEED_PAGE_SIZE } from "@/lib/services/posts";
import { setProfilePrivacy } from "@/lib/services/profile-privacy";
import { findProfileUser, getProfileCommentsPage, getProfilePostsPage, getUserProfile } from "@/lib/services/users";
import type { Page } from "@aresocial/shared/api";
import type { ServiceResult } from "@aresocial/shared/result";
import { expectFail, expectOk, makeCommunity, makePost, makeUser } from "./factories";

// The actions run as a guest.
vi.mock("@/auth", () => ({ auth: async () => null }));

/** Every post and comment on a profile, batch after batch (#362). */

const POSTS = FEED_PAGE_SIZE + 5;
const COMMENTS = 25;

/** An author with more than one batch of each, all stored at the same moment. */
async function scene() {
  const ada = await makeUser();
  const viewer = await makeUser();
  const community = await makeCommunity(ada);
  const createdAt = new Date(Date.now() - 86_400_000);
  const post = await makePost(ada, community, "Post 0");
  await prisma.post.update({ where: { id: post.id }, data: { createdAt } });
  await prisma.post.createMany({
    data: Array.from({ length: POSTS - 1 }, (_, i) => ({
      title: `Post ${i + 1}`,
      userId: ada.id,
      communityId: community.id,
      status: "PUBLISHED" as const,
      createdAt,
    })),
  });
  await prisma.comment.createMany({
    data: Array.from({ length: COMMENTS }, (_, i) => ({ body: `C${i}`, userId: ada.id, postId: post.id, createdAt })),
  });
  return { username: ada.username!, ada, viewer };
}

const profileAs = async (username: string, viewerId: string | null) => getUserProfile((await findProfileUser(username))!, viewerId);

type Batch<T = object> = Promise<ServiceResult<Page<{ id: string } & T>>>;
type ProfileList = {
  list: "posts" | "comments";
  total: number;
  next: (username: string, viewerId: string | null, cursor?: string | null) => Batch;
  action: (username: string, cursor: string) => Batch<{ asOf: number }>;
  hide: { hidePosts: true } | { hideComments: true };
};
const lists: ProfileList[] = [
  { list: "posts", total: POSTS, next: getProfilePostsPage, action: loadProfilePostsAction, hide: { hidePosts: true } },
  { list: "comments", total: COMMENTS, next: getProfileCommentsPage, action: loadProfileCommentsAction, hide: { hideComments: true } },
];

describe.each(lists)("profile $list", ({ list, total, next, action, hide }) => {
  it("continue after the page's first batch without gaps or repeats, also at the same time", async () => {
    const { username, viewer } = await scene();
    for (const viewerId of [null, viewer.id]) {
      const profile = await profileAs(username, viewerId);
      expect(profile.stats[list]).toBe(total);
      const first = profile[list];
      expect(first.nextCursor).toBeTruthy();
      const rest = expectOk(await next(username, viewerId, first.nextCursor));
      expect(rest.nextCursor).toBeNull();
      const ids = [...first.items, ...rest.items].map((item) => item.id);
      expect(ids).toHaveLength(total);
      expect(new Set(ids).size).toBe(total);
    }
  });

  it("load through the page's action, dated for votes", async () => {
    const { username } = await scene();
    const first = (await profileAs(username, null))[list];
    const rest = expectOk(await action(username, first.nextCursor!));
    expect(rest.items).toHaveLength(total - first.items.length);
    expect(rest.items[0].asOf).toEqual(expect.any(Number));
  });

  it("stop when they are hidden, the viewer is blocked or the account is being deleted in between", async () => {
    const { username, ada, viewer } = await scene();
    const { nextCursor } = (await profileAs(username, viewer.id))[list];

    expectOk(await setProfilePrivacy(ada.id, hide));
    expectFail(await next(username, viewer.id, nextCursor), "HIDDEN_BY_USER");
    // Still there for the owner.
    expectOk(await next(username, ada.id, nextCursor));

    expectOk(await setProfilePrivacy(ada.id, { hidePosts: false, hideComments: false }));
    expectOk(await blockUser(ada.id, { userId: viewer.id }));
    expectFail(await next(username, viewer.id, nextCursor), "NOT_FOUND");
    expectOk(await next(username, null, nextCursor));

    await prisma.user.update({ where: { id: ada.id }, data: { deletionScheduledAt: new Date(Date.now() + 86_400_000) } });
    expectFail(await next(username, null, nextCursor), "NOT_FOUND");
  });

  it("send nothing of someone the viewer blocked, on any batch", async () => {
    const { username, ada, viewer } = await scene();
    const { nextCursor } = (await profileAs(username, viewer.id))[list];
    expectOk(await blockUser(viewer.id, { userId: ada.id }));
    const profile = await profileAs(username, viewer.id);
    expect(profile.viewerHasBlocked).toBe(true);
    expect(profile[list]).toEqual({ items: [], nextCursor: null });
    expect(expectOk(await next(username, viewer.id, nextCursor))).toEqual({ items: [], nextCursor: null });
  });
});
