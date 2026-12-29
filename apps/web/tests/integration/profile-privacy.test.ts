import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { getProfilePrivacy, setProfilePrivacy } from "@/lib/services/profile-privacy";
import { search } from "@/lib/services/search";
import { findProfileUser, getUserProfile } from "@/lib/services/users";
import { parseSearchParams } from "@aresocial/shared/validations/search";
import type { ProfilePrivacyInput } from "@aresocial/shared/validations/profile-privacy";
import { expectFail, expectOk, makeComment, makeCommunity, makeGlobalModerator, makeModerator, makePost, makeUser } from "./factories";

/** Profile visibility (#317): hide my communities, posts and comments from my profile. */

let ipSeq = 0;
const ip = () => `10.31.${Math.floor(ipSeq / 250)}.${(ipSeq++ % 250) + 1}`;

async function scene(privacy: ProfilePrivacyInput = {}) {
  const ada = await makeUser();
  const stranger = await makeUser();
  const mod = await makeUser();
  await makeGlobalModerator(mod);
  const community = await makeCommunity(ada);
  const other = await makeCommunity(stranger);
  await makeModerator(ada, other);
  const post = await makePost(ada, community, "Engines and looms");
  await makeComment(ada, post, "Notes on the engine");
  if (Object.keys(privacy).length) expectOk(await setProfilePrivacy(ada.id, privacy));
  return { ada, stranger, mod, community, other, post };
}

async function profileAs(username: string, viewerId: string | null) {
  const user = await findProfileUser(username);
  return getUserProfile(user!, viewerId);
}

describe("settings", () => {
  it("are all off by default, change one at a time and log each change", async () => {
    const user = await makeUser();
    expect(await getProfilePrivacy(user.id)).toEqual({ hidePosts: false, hideComments: false, hideCommunities: false });

    expect(expectOk(await setProfilePrivacy(user.id, { hideComments: true }))).toEqual({
      hidePosts: false,
      hideComments: true,
      hideCommunities: false,
    });
    expectOk(await setProfilePrivacy(user.id, { hidePosts: true, hideComments: true }));
    expect(await getProfilePrivacy(user.id)).toEqual({ hidePosts: true, hideComments: true, hideCommunities: false });

    // Only real changes are logged: setting hideComments to true again isn't.
    const log = await prisma.preferenceChange.findMany({ where: { userId: user.id }, orderBy: { changedAt: "asc" } });
    expect(log.map((c) => [c.key, c.value])).toEqual([
      ["hideComments", true],
      ["hidePosts", true],
    ]);
  });

  it("refuses an empty change or unknown keys", async () => {
    const user = await makeUser();
    expectFail(await setProfilePrivacy(user.id, {}), "INVALID");
    expectFail(await setProfilePrivacy(user.id, { hideKarma: true }), "INVALID");
    expectFail(await setProfilePrivacy(user.id, { hidePosts: "yes" }), "INVALID");
  });
});

describe("profile page", () => {
  it("shows everything when nothing is hidden", async () => {
    const { ada, stranger } = await scene();
    const p = await profileAs(ada.username!, stranger.id);
    expect(p.hidden).toEqual({ posts: false, comments: false, communities: false });
    expect(p.hiddenFromOthers).toEqual({ posts: false, comments: false, communities: false });
    expect(p.stats).toEqual({ posts: 1, comments: 1, communities: 2 });
    expect(p.posts.items).toHaveLength(1);
    expect(p.comments.items).toHaveLength(1);
  });

  it.each([
    ["hidePosts", "posts"],
    ["hideComments", "comments"],
    ["hideCommunities", "communities"],
  ] as const)("%s hides only that list, from guests and other users", async (key, section) => {
    const { ada, stranger } = await scene({ [key]: true });
    for (const viewerId of [null, stranger.id]) {
      const p = await profileAs(ada.username!, viewerId);
      expect(p.hidden).toEqual({ posts: false, comments: false, communities: false, [section]: true });
      expect(p.hiddenFromOthers).toEqual({ posts: false, comments: false, communities: false });
      expect(p.stats[section]).toBeNull();
      const lists = { posts: p.posts.items, comments: p.comments.items, communities: p.communities };
      expect(lists[section]).toEqual([]);
      // The other lists are untouched.
      for (const other of (["posts", "comments", "communities"] as const).filter((s) => s !== section)) {
        expect(lists[other].length).toBeGreaterThan(0);
        expect(p.stats[other]).toBeGreaterThan(0);
      }
      // Moderated communities and karma stay visible.
      expect(p.moderates.length).toBe(2);
    }
  });

  it("still shows everything to the owner and global moderators, marked hidden from others", async () => {
    const { ada, mod } = await scene({ hidePosts: true, hideComments: true, hideCommunities: true });
    for (const viewerId of [ada.id, mod.id]) {
      const p = await profileAs(ada.username!, viewerId);
      expect(p.hidden).toEqual({ posts: false, comments: false, communities: false });
      expect(p.hiddenFromOthers).toEqual({ posts: true, comments: true, communities: true });
      expect(p.stats).toEqual({ posts: 1, comments: 1, communities: 2 });
      expect(p.posts.items).toHaveLength(1);
      expect(p.comments.items).toHaveLength(1);
      expect(p.communities).toHaveLength(2);
    }
  });

  it("gives a moderator of the community they post in no exception", async () => {
    const { ada, stranger, community } = await scene({ hidePosts: true });
    await makeModerator(stranger, community);
    const p = await profileAs(ada.username!, stranger.id);
    expect(p.hidden.posts).toBe(true);
    expect(p.posts).toEqual({ items: [], nextCursor: null });
  });
});

describe("by: search", () => {
  async function results(q: string, type: "posts" | "comments", viewerId: string | null) {
    const result = expectOk(await search(parseSearchParams({ q, type }), { viewerId, ip: ip() }));
    if (result.type !== type) throw new Error(`expected ${type}`);
    return result.items.length;
  }

  it("finds none of the hidden posts or comments, except for the owner and global moderators", async () => {
    const { ada, stranger, mod } = await scene({ hidePosts: true, hideComments: true });
    for (const viewerId of [null, stranger.id]) {
      expect(await results(`engine by:${ada.username}`, "posts", viewerId)).toBe(0);
      expect(await results(`engine by:${ada.username}`, "comments", viewerId)).toBe(0);
      // A plain keyword search still finds them: they're public where they were posted.
      expect(await results("engines looms", "posts", viewerId)).toBe(1);
      expect(await results("notes engine", "comments", viewerId)).toBe(1);
    }
    for (const viewerId of [ada.id, mod.id]) {
      expect(await results(`engine by:${ada.username}`, "posts", viewerId)).toBe(1);
      expect(await results(`engine by:${ada.username}`, "comments", viewerId)).toBe(1);
    }
  });

  it("hides only the kind that was switched off", async () => {
    const { ada, stranger } = await scene({ hideComments: true });
    expect(await results(`engine by:${ada.username}`, "posts", stranger.id)).toBe(1);
    expect(await results(`engine by:${ada.username}`, "comments", stranger.id)).toBe(0);
  });
});
