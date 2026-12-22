import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Permission rules for owners, community moderators and global moderators.
 * Prisma is mocked: these tests pin down the rules, not the queries.
 */
const db = vi.hoisted(() => ({
  globalModerator: { findUnique: vi.fn() },
  // The authenticator app global moderators need (#348).
  user: { findFirst: vi.fn() },
  community: { findUnique: vi.fn() },
  communityModerator: { findUnique: vi.fn(), findMany: vi.fn() },
}));

vi.mock("@/lib/prisma", () => ({ prisma: db }));

import { getModerationContext, getModeratorScope } from "@/lib/moderation/permissions";

const USER = "user-1";
const COMMUNITY = "community-1";

type Setup = {
  global?: boolean;
  ownerId?: string | null;
  mod?: { canManagePosts: boolean; canRestrictUsers: boolean; canManageSettings: boolean } | null;
};

function setup({ global = false, ownerId = "someone-else", mod = null, authenticator = true }: Setup & { authenticator?: boolean }) {
  db.globalModerator.findUnique.mockResolvedValue(global ? { userId: USER } : null);
  db.user.findFirst.mockResolvedValue(authenticator ? { id: USER } : null);
  db.community.findUnique.mockResolvedValue(ownerId === null ? null : { ownerId, name: "arel" });
  db.communityModerator.findUnique.mockResolvedValue(mod);
}

const NO_FLAGS = { canManagePosts: false, canRestrictUsers: false, canManageSettings: false };

describe("getModerationContext", () => {
  beforeEach(() => vi.clearAllMocks());

  it("gives a regular member no access", async () => {
    setup({});
    expect(await getModerationContext(USER, COMMUNITY)).toEqual({
      communityName: "arel",
      isGlobalModerator: false,
      isCommunityOwner: false,
      isCommunityModerator: false,
      canManagePosts: false,
      canRestrictUsers: false,
      canManageSettings: false,
      canGovernCommunity: false,
      hasAnyAccess: false,
    });
  });

  it("gives the owner every permission including governance", async () => {
    setup({ ownerId: USER });
    expect(await getModerationContext(USER, COMMUNITY)).toMatchObject({
      isCommunityOwner: true,
      canManagePosts: true,
      canRestrictUsers: true,
      canManageSettings: true,
      canGovernCommunity: true,
      hasAnyAccess: true,
    });
  });

  it("gives a global moderator every permission in any community", async () => {
    setup({ global: true });
    expect(await getModerationContext(USER, COMMUNITY)).toMatchObject({
      isGlobalModerator: true,
      isCommunityOwner: false,
      canManagePosts: true,
      canRestrictUsers: true,
      canManageSettings: true,
      canGovernCommunity: true,
      hasAnyAccess: true,
    });
  });

  it("gives a global moderator without an authenticator app no global powers (#348)", async () => {
    setup({ global: true, authenticator: false });
    expect(await getModerationContext(USER, COMMUNITY)).toMatchObject({
      isGlobalModerator: false,
      canManagePosts: false,
      canGovernCommunity: false,
      hasAnyAccess: false,
    });
  });

  it.each([
    ["canManagePosts", { ...NO_FLAGS, canManagePosts: true }],
    ["canRestrictUsers", { ...NO_FLAGS, canRestrictUsers: true }],
    ["canManageSettings", { ...NO_FLAGS, canManageSettings: true }],
  ] as const)("gives a community moderator only the granted %s", async (flag, mod) => {
    setup({ mod });
    const ctx = await getModerationContext(USER, COMMUNITY);

    expect(ctx.isCommunityModerator).toBe(true);
    expect(ctx.hasAnyAccess).toBe(true);
    for (const key of Object.keys(NO_FLAGS) as (keyof typeof NO_FLAGS)[]) {
      expect(ctx[key]).toBe(key === flag);
    }
  });

  it("never lets a community moderator govern, even with every flag", async () => {
    setup({ mod: { canManagePosts: true, canRestrictUsers: true, canManageSettings: true } });
    expect((await getModerationContext(USER, COMMUNITY)).canGovernCommunity).toBe(false);
  });

  it("still counts a moderator with no flags as having access", async () => {
    setup({ mod: NO_FLAGS });
    expect(await getModerationContext(USER, COMMUNITY)).toMatchObject({
      isCommunityModerator: true,
      hasAnyAccess: true,
      canManagePosts: false,
    });
  });

  it("reports a missing community", async () => {
    setup({ ownerId: null });
    expect(await getModerationContext(USER, COMMUNITY)).toMatchObject({
      communityName: null,
      isCommunityOwner: false,
      hasAnyAccess: false,
    });
  });

  it("queries by the given user and community", async () => {
    setup({});
    await getModerationContext(USER, COMMUNITY);
    expect(db.globalModerator.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: USER } }));
    expect(db.community.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { id: COMMUNITY } }));
    expect(db.communityModerator.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId_communityId: { userId: USER, communityId: COMMUNITY } } })
    );
  });
});

describe("getModeratorScope", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists the communities a moderator is assigned to", async () => {
    db.globalModerator.findUnique.mockResolvedValue(null);
    db.communityModerator.findMany.mockResolvedValue([{ communityId: "a" }, { communityId: "b" }]);

    expect(await getModeratorScope(USER)).toEqual({ isGlobalModerator: false, assignedCommunityIds: ["a", "b"] });
  });

  it("flags global moderators", async () => {
    db.globalModerator.findUnique.mockResolvedValue({ userId: USER });
    db.communityModerator.findMany.mockResolvedValue([]);

    expect(await getModeratorScope(USER)).toEqual({ isGlobalModerator: true, assignedCommunityIds: [] });
  });
});
