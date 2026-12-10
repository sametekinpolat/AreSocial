import { describe, expect, it } from "vitest";
import { deleteComment } from "@/lib/services/comments";
import { deletePost } from "@/lib/services/posts";
import { findProfileUser, getUserProfile, getViewerHandle, isUsernameAvailable } from "@/lib/services/users";
import { join, makeComment, makeCommunity, makeModerator, makePost, makeUser } from "./factories";

describe("users", () => {
  it("checks username availability", async () => {
    await makeUser({ username: "ada" });
    expect(await isUsernameAvailable("ada")).toBe(false);
    expect(await isUsernameAvailable("grace")).toBe(true);
    expect(await isUsernameAvailable("  ")).toBeNull();
  });

  it("returns the viewer's handle", async () => {
    const user = await makeUser({ username: "ada" });
    expect(await getViewerHandle(user.id)).toBe("ada");
    expect(await getViewerHandle(null)).toBeNull();
  });

  it("builds a profile from live content only, with roles", async () => {
    const ada = await makeUser({ username: "ada" });
    const viewer = await makeUser();
    const owned = await makeCommunity(ada, "ada_club");
    const moderated = await makeCommunity(viewer, "viewer_club");
    await makeModerator(ada, moderated, { canManagePosts: true });

    const kept = await makePost(ada, owned, "Kept");
    const removed = await makePost(ada, owned, "Removed");
    await deletePost(ada.id, removed.id);
    await makeComment(ada, kept, "kept");
    const gone = await makeComment(ada, kept, "gone");
    await deleteComment(ada.id, gone.id);
    await join(viewer, owned);

    const profile = await getUserProfile((await findProfileUser("ada"))!, viewer.id);

    expect(profile.stats).toEqual({ posts: 1, comments: 1, communities: 2 });
    expect(profile.posts.map((p) => p.title)).toEqual(["Kept"]);
    expect(profile.moderates).toEqual(
      expect.arrayContaining([
        { name: "ada_club", role: "owner" },
        { name: "viewer_club", role: "moderator" },
      ])
    );
    expect(profile.isOwnProfile).toBe(false);
    expect(profile.viewerJoinedIds.sort()).toEqual([owned.id, moderated.id].sort());
    expect(await findProfileUser("nobody")).toBeNull();
  });
});
