import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { blockUser } from "@/lib/services/blocks";
import { deleteComment } from "@/lib/services/comments";
import { GET as getProfile } from "@/app/api/v1/users/[username]/route";
import { GET as getProfilePosts } from "@/app/api/v1/users/[username]/posts/route";
import { GET as getProfileComments } from "@/app/api/v1/users/[username]/comments/route";
import { PATCH as patchProfile } from "@/app/api/v1/me/profile/route";
import { GET as getPrivacyRoute, PUT as putPrivacyRoute } from "@/app/api/v1/me/profile-privacy/route";
import { GET as getPostComments } from "@/app/api/v1/posts/[id]/comments/route";
import { GET as getPostRoute } from "@/app/api/v1/posts/[id]/route";
import type { ApiError, Page, ProfileComment, ProfilePrivacyResponse, UpdateProfileResponse, UserProfileResponse } from "@aresocial/shared/api";
import type { CommentsPage } from "@aresocial/shared/comments";
import type { FeedPostData } from "@aresocial/shared/posts";
import { expectOk, join, makeComment, makeCommunity, makeGlobalModerator, makeModerator, makePost } from "./factories";
import { ctx, errorCode, json, makeAppUser, patchJson, putJson, request, tokenFor } from "./api-helpers";

/** Profiles over the API (#163) and author usernames for "u/" links (#183). */

const profile = (username: string, token?: string) =>
  getProfile(request(`/api/v1/users/${username}`, { token }), ctx({ username }));
const posts = (username: string, token?: string, cursor?: string) =>
  getProfilePosts(request(`/api/v1/users/${username}/posts`, { token, query: cursor ? { cursor } : {} }), ctx({ username }));
const comments = (username: string, token?: string, cursor?: string) =>
  getProfileComments(request(`/api/v1/users/${username}/comments`, { token, query: cursor ? { cursor } : {} }), ctx({ username }));

async function scene() {
  const ada = await makeAppUser();
  const viewer = await makeAppUser();
  const community = await makeCommunity(ada);
  await join(viewer, community);
  const post = await makePost(ada, community, "Engines");
  return { ada, viewer, community, post };
}

describe("GET /api/v1/users/{username}", () => {
  it("returns the header, stats, communities and moderated communities", async () => {
    const { ada, viewer, community, post } = await scene();
    await prisma.user.update({ where: { id: ada.id }, data: { name: "Ada Lovelace" } });
    const other = await makeCommunity(viewer);
    await makeModerator(ada, other);
    await makeComment(ada, post, "First!");

    const body = await json<UserProfileResponse>(await profile(ada.username!, await tokenFor(viewer)), 200);
    expect(body.user).toMatchObject({ id: ada.id, username: ada.username, name: "Ada Lovelace" });
    expect(body).not.toHaveProperty("user.email");
    expect(body).toMatchObject({ isOwnProfile: false, viewerHasBlocked: false, stats: { posts: 1, comments: 1, communities: 2 } });
    expect(body.communities.map((c) => [c.name, c.viewerIsMember]).sort()).toEqual(
      [
        [community.name, true],
        [other.name, true],
      ].sort()
    );
    expect(body.moderates).toEqual(
      expect.arrayContaining([
        { name: community.name, role: "owner" },
        { name: other.name, role: "moderator" },
      ])
    );
  });

  it("works for guests and marks your own profile", async () => {
    const { ada } = await scene();
    const guest = await json<UserProfileResponse>(await profile(ada.username!), 200);
    expect(guest.isOwnProfile).toBe(false);
    expect(guest.communities.every((c) => !c.viewerIsMember)).toBe(true);
    const own = await json<UserProfileResponse>(await profile(ada.username!, await tokenFor(ada)), 200);
    expect(own.isOwnProfile).toBe(true);
  });

  it("is a 404 for unknown accounts and for someone who blocked you", async () => {
    const { ada, viewer } = await scene();
    expect(await errorCode(await profile("nobody_here"), 404)).toBe("NOT_FOUND");
    expectOk(await blockUser(ada.id, { userId: viewer.id }));
    const token = await tokenFor(viewer);
    expect(await errorCode(await profile(ada.username!, token), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await posts(ada.username!, token), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await comments(ada.username!, token), 404)).toBe("NOT_FOUND");
  });

  it("sends no posts or comments of someone you blocked", async () => {
    const { ada, viewer, post } = await scene();
    await makeComment(ada, post, "Hidden");
    expectOk(await blockUser(viewer.id, { userId: ada.id }));
    const token = await tokenFor(viewer);
    expect((await json<UserProfileResponse>(await profile(ada.username!, token), 200)).viewerHasBlocked).toBe(true);
    expect(await json<Page<FeedPostData>>(await posts(ada.username!, token), 200)).toEqual({ items: [], nextCursor: null });
    expect(await json<Page<ProfileComment>>(await comments(ada.username!, token), 200)).toEqual({ items: [], nextCursor: null });
  });

  it("refuses a bad token", async () => {
    const { ada } = await scene();
    expect(await errorCode(await profile(ada.username!, "not-a-token"), 401)).toBe("UNAUTHORIZED");
  });
});

describe("GET /api/v1/users/{username}/posts and /comments", () => {
  it("pages through posts newest first, without pinned posts jumping ahead", async () => {
    const { ada, community } = await scene();
    const start = Date.now() - 86_400_000;
    for (let i = 0; i < 30; i++) {
      await prisma.post.create({
        data: { title: `P${i}`, userId: ada.id, communityId: community.id, status: "PUBLISHED", createdAt: new Date(start + i * 1000) },
      });
    }
    await prisma.post.updateMany({ where: { title: "P0" }, data: { isPinned: true } });

    const first = await json<Page<FeedPostData>>(await posts(ada.username!), 200);
    expect(first.items[0].title).toBe("Engines");
    expect(first.items[1].title).toBe("P29");
    expect(first.nextCursor).toBeTruthy();
    const second = await json<Page<FeedPostData>>(await posts(ada.username!, undefined, first.nextCursor!), 200);
    expect(second.nextCursor).toBeNull();
    const titles = [...first.items, ...second.items].map((p) => p.title);
    expect(new Set(titles).size).toBe(31);
    expect(titles.at(-1)).toBe("P0");
  });

  it("pages through comments newest first, without deleted ones", async () => {
    const { ada, post } = await scene();
    const made = [];
    for (let i = 0; i < 22; i++) made.push(await makeComment(ada, post, `C${i}`));
    for (const [i, c] of made.entries()) {
      await prisma.comment.update({ where: { id: c.id }, data: { createdAt: new Date(Date.now() - (100 - i) * 1000) } });
    }
    expectOk(await deleteComment(ada.id, made[21].id));

    const first = await json<Page<ProfileComment>>(await comments(ada.username!), 200);
    expect(first.items[0]).toMatchObject({ body: "C20", postId: post.id, postTitle: "Engines", score: 1 });
    const second = await json<Page<ProfileComment>>(await comments(ada.username!, undefined, first.nextCursor!), 200);
    expect([...first.items, ...second.items].map((c) => c.body)).toEqual(Array.from({ length: 21 }, (_, i) => `C${20 - i}`));
    expect(second.nextCursor).toBeNull();
  });

  it("refuses a cursor from another list", async () => {
    const { ada, community } = await scene();
    for (let i = 0; i < 26; i++) await makePost(ada, community, `Post X${i}`);
    const first = await json<Page<FeedPostData>>(await posts(ada.username!), 200);
    expect(await errorCode(await comments(ada.username!, undefined, first.nextCursor!), 400)).toBe("INVALID");
  });
});

describe("PATCH /api/v1/me/profile", () => {
  it("sets and clears the display name", async () => {
    const { ada } = await scene();
    const token = await tokenFor(ada);
    const set = await json<UpdateProfileResponse>(await patchProfile(patchJson("/api/v1/me/profile", { name: "  Ada  " }, { token }), ctx()), 200);
    expect(set.user).toEqual({ id: ada.id, username: ada.username, name: "Ada" });
    const cleared = await json<UpdateProfileResponse>(await patchProfile(patchJson("/api/v1/me/profile", { name: "" }, { token }), ctx()), 200);
    expect(cleared.user.name).toBeNull();
  });

  it("refuses names over the limit and guests", async () => {
    const { ada } = await scene();
    const token = await tokenFor(ada);
    expect(await errorCode(await patchProfile(patchJson("/api/v1/me/profile", { name: "a".repeat(51) }, { token }), ctx()), 400)).toBe("INVALID");
    expect(await errorCode(await patchProfile(patchJson("/api/v1/me/profile", { name: "Ada" }), ctx()), 401)).toBe("UNAUTHORIZED");
  });
});

describe("author usernames (#183)", () => {
  it("sends authorUsername with posts and comments, null without a username", async () => {
    const { ada, post } = await scene();
    const comment = await makeComment(ada, post, "Hi");
    // An account mid-onboarding, as old data might hold.
    await prisma.user.update({ where: { id: ada.id }, data: { username: null, name: "Ada Lovelace" } });

    const p = await json<FeedPostData>(await getPostRoute(request(`/api/v1/posts/${post.id}`), ctx({ id: post.id })), 200);
    expect(p).toMatchObject({ authorHandle: "Ada Lovelace", authorUsername: null });
    const { items: list } = await json<CommentsPage>(await getPostComments(request(`/api/v1/posts/${post.id}/comments`), ctx({ id: post.id })), 200);
    expect(list.find((c) => c.id === comment.id)).toMatchObject({ authorHandle: "Ada Lovelace", authorUsername: null });
  });
});

describe("profile visibility (#317)", () => {
  const getPrivacy = (token?: string) => getPrivacyRoute(request("/api/v1/me/profile-privacy", { token }), ctx());
  const putPrivacy = (body: unknown, token?: string) =>
    putPrivacyRoute(putJson("/api/v1/me/profile-privacy", body, { token }), ctx());

  it("GET and PUT /api/v1/me/profile-privacy change one switch at a time", async () => {
    const { ada } = await scene();
    const token = await tokenFor(ada);
    expect(await json<ProfilePrivacyResponse>(await getPrivacy(token), 200)).toEqual({
      hidePosts: false,
      hideComments: false,
      hideCommunities: false,
    });
    expect(await json<ProfilePrivacyResponse>(await putPrivacy({ hidePosts: true }, token), 200)).toEqual({
      hidePosts: true,
      hideComments: false,
      hideCommunities: false,
    });
    expect(await json<ProfilePrivacyResponse>(await getPrivacy(token), 200)).toMatchObject({ hidePosts: true });
    expect(await errorCode(await putPrivacy({}, token), 400)).toBe("INVALID");
    expect(await errorCode(await getPrivacy(), 401)).toBe("UNAUTHORIZED");
    expect(await errorCode(await putPrivacy({ hidePosts: true }), 401)).toBe("UNAUTHORIZED");
  });

  it("hides the lists from guests and others, with 403 HIDDEN_BY_USER for posts and comments", async () => {
    const { ada, viewer, post } = await scene();
    await makeComment(ada, post, "First!");
    const adaToken = await tokenFor(ada);
    await json(await putPrivacy({ hidePosts: true, hideComments: true, hideCommunities: true }, adaToken), 200);

    for (const token of [undefined, await tokenFor(viewer)]) {
      const body = await json<UserProfileResponse>(await profile(ada.username!, token), 200);
      expect(body.hidden).toEqual({ posts: true, comments: true, communities: true });
      expect(body.hiddenFromOthers).toEqual({ posts: false, comments: false, communities: false });
      expect(body.stats).toEqual({ posts: null, comments: null, communities: null });
      expect(body.communities).toEqual([]);
      expect(body.moderates.length).toBeGreaterThan(0);

      const hiddenPosts = await json<ApiError>(await posts(ada.username!, token), 403);
      expect(hiddenPosts.error).toEqual({ code: "HIDDEN_BY_USER", message: `u/${ada.username} has made their posts private.` });
      const hiddenComments = await json<ApiError>(await comments(ada.username!, token), 403);
      expect(hiddenComments.error.code).toBe("HIDDEN_BY_USER");
    }
  });

  it("still serves them to the owner and to global moderators, marked hidden from others", async () => {
    const { ada, viewer, post } = await scene();
    await makeComment(ada, post, "First!");
    await makeGlobalModerator(viewer);
    await json(await putPrivacy({ hidePosts: true, hideComments: true, hideCommunities: true }, await tokenFor(ada)), 200);

    for (const user of [ada, viewer]) {
      const token = await tokenFor(user);
      const body = await json<UserProfileResponse>(await profile(ada.username!, token), 200);
      expect(body.hidden).toEqual({ posts: false, comments: false, communities: false });
      expect(body.hiddenFromOthers).toEqual({ posts: true, comments: true, communities: true });
      expect(body.stats).toEqual({ posts: 1, comments: 1, communities: 1 });
      expect((await json<Page<FeedPostData>>(await posts(ada.username!, token), 200)).items).toHaveLength(1);
      expect((await json<Page<ProfileComment>>(await comments(ada.username!, token), 200)).items).toHaveLength(1);
    }
  });
});
