import { prisma } from "@/lib/prisma";
import { ModActionType } from "@/generated/prisma/client";
import {
  CreateFlairBodySchema,
  FLAIR_LIMITS,
  FLAIR_REQUIRED_MESSAGE,
  UpdateFlairBodySchema,
  type FlairOption,
  type ManagedFlair,
} from "@aresocial/shared/validations/flair";
import { fail, guard, invalid, isUniqueViolation, ok, type ServiceFail, type ServiceResult } from "@/lib/services/result";
import { isFail, requirePermission, writeModLog, type InCommunity } from "@/lib/moderation/guard";
import { lockContent } from "@/lib/moderation/hide-content";
import { displayOrder, isFullOrder, lockCommunityLists } from "@/lib/services/community-lists";
import { liveCommunityWhere } from "@/lib/queries/community-visibility";

/**
 * Post flairs (#320). Moderators who can manage settings create, rename,
 * recolour, reorder, retire and delete them (until #313 adds its own
 * permission). Authors pick one of the active flairs; a retired flair stays
 * on the posts that have it.
 */

const DENIED = "Unauthorized: you do not have permission to manage flairs.";
const DUPLICATE = "This community already has a flair with that name.";

const optionSelect = { id: true, name: true, colorHex: true } as const;

// ─── Reads ────────────────────────────────────────────────────────────────────

/** The flairs authors can pick, in display order. */
export async function getActiveFlairs(communityId: string): Promise<FlairOption[]> {
  return prisma.postFlair.findMany({ where: { communityId, active: true, community: liveCommunityWhere }, select: optionSelect, orderBy: displayOrder });
}

/** Every flair, retired ones too, with how many posts carry each: the settings list. */
export async function getManagedFlairs(communityId: string): Promise<ManagedFlair[]> {
  const rows = await prisma.postFlair.findMany({
    where: { communityId },
    select: { ...optionSelect, active: true, displayOrder: true, _count: { select: { posts: true } } },
    orderBy: displayOrder,
  });
  return rows.map(({ _count, ...flair }) => ({ ...flair, postCount: _count.posts }));
}

/** The composer's choices for a community, and whether one is needed. */
export async function getComposerFlairs(communityId: string): Promise<{ flairs: FlairOption[]; required: boolean }> {
  const [flairs, community] = await Promise.all([
    getActiveFlairs(communityId),
    prisma.community.findUnique({ where: { id: communityId }, select: { flairRequired: true } }),
  ]);
  // A requirement nobody can meet is no requirement (every flair retired).
  return { flairs, required: !!community?.flairRequired && flairs.length > 0 };
}

// ─── Posts ────────────────────────────────────────────────────────────────────

/**
 * Checks the flair an author chose for a post in `communityId`. `current` is
 * the post's flair when editing: keeping it is always fine, even if it has
 * been retired since. `undefined` (edit without a flair) keeps the flair and
 * is never checked. Returns the failure, or null.
 */
export async function checkPostFlair(
  communityId: string,
  flairId: string | null | undefined,
  current: string | null = null
): Promise<ServiceFail | null> {
  if (flairId === undefined) return null;
  if (flairId === null) {
    const { required } = await getComposerFlairs(communityId);
    return required ? fail("INVALID", FLAIR_REQUIRED_MESSAGE) : null;
  }
  if (flairId === current) return null;
  const flair = await prisma.postFlair.findUnique({ where: { id: flairId }, select: { communityId: true, active: true } });
  if (!flair || flair.communityId !== communityId) return fail("INVALID", "That flair isn't one of this community's.");
  if (!flair.active) return fail("INVALID", "That flair has been retired. Pick another one.");
  return null;
}

/**
 * A moderator changes the flair of any post in their community (`null`
 * removes it). Needs "manage posts"; logged as CHANGE_POST_FLAIR.
 */
export async function setPostFlair(
  userId: string,
  postId: string,
  communityId: string,
  flairId: string | null
): Promise<ServiceResult<InCommunity>> {
  const ctx = await requirePermission(userId, communityId, "canManagePosts");
  if (isFail(ctx)) return ctx;

  const post = await prisma.post.findUnique({ where: { id: postId }, select: { isDeleted: true, communityId: true, flairId: true, userId: true } });
  if (!post || post.isDeleted) return fail("NOT_FOUND", "Post not found.");
  if (post.communityId !== communityId) return fail("INVALID", "Post does not belong to this community.");
  if (post.flairId === flairId) return ok("Flair unchanged.", { communityName: ctx.communityName });
  if (flairId) {
    const problem = await checkPostFlair(communityId, flairId);
    if (problem) return problem;
  }

  return guard("setPostFlair", "Something went wrong while changing the flair.", async () => {
    const result = await prisma.$transaction(async (tx) => {
      // Read again after the lock: two moderators at once log what each really changed (#474).
      await lockContent(tx, { postId });
      const current = await tx.post.findUnique({ where: { id: postId }, select: { isDeleted: true, flairId: true } });
      if (!current || current.isDeleted) return "gone";
      if (current.flairId === flairId) return "unchanged";
      await tx.post.update({ where: { id: postId }, data: { flairId } });
      await writeModLog(tx, {
        communityId,
        moderatorId: userId,
        action: ModActionType.CHANGE_POST_FLAIR,
        targetPostId: postId,
        targetUserId: post.userId,
        details: { from: current.flairId, to: flairId },
      });
      return "changed";
    });
    if (result === "gone") return fail("NOT_FOUND", "Post not found.");
    if (result === "unchanged") return ok("Flair unchanged.", { communityName: ctx.communityName });
    return ok(flairId ? "Flair changed." : "Flair removed.", { communityName: ctx.communityName });
  });
}

// ─── Managing flairs ──────────────────────────────────────────────────────────

/** Loads a flair of this community, or why it can't be changed. */
async function findFlair(flairId: string, communityId: string) {
  const flair = await prisma.postFlair.findUnique({ where: { id: flairId }, select: { communityId: true, active: true } });
  if (!flair) return fail("NOT_FOUND", "Flair not found.");
  if (flair.communityId !== communityId) return fail("INVALID", "Flair does not belong to this community.");
  return flair;
}

export async function createFlair(
  userId: string,
  communityId: string,
  input: unknown
): Promise<ServiceResult<InCommunity & { id: string }>> {
  const ctx = await requirePermission(userId, communityId, "canManageSettings", DENIED);
  if (isFail(ctx)) return ctx;
  const validated = CreateFlairBodySchema.safeParse(input);
  if (!validated.success) return invalid(validated.error, "Flair could not be added.");

  const community = await prisma.community.findUnique({ where: { id: communityId }, select: { isUserProfile: true } });
  if (!community || community.isUserProfile) return fail("INVALID", "Profiles don't have flairs.");

  return guard("createFlair", "Something went wrong while adding the flair.", async () => {
    try {
      const flair = await prisma.$transaction(async (tx) => {
        await lockCommunityLists(tx, communityId);
        const { _count, _max } = await tx.postFlair.aggregate({ where: { communityId }, _count: true, _max: { displayOrder: true } });
        if (_count >= FLAIR_LIMITS.perCommunityMax) return null;
        const created = await tx.postFlair.create({
          data: { communityId, ...validated.data, displayOrder: (_max.displayOrder ?? -1) + 1 },
          select: { id: true },
        });
        await writeModLog(tx, { communityId, moderatorId: userId, action: ModActionType.UPDATE_SETTINGS, details: { flairAdded: created.id } });
        return created;
      });
      if (!flair) {
        return fail("CONFLICT", `A community can have up to ${FLAIR_LIMITS.perCommunityMax} flairs. Delete one you no longer use first.`);
      }
      return ok("Flair added.", { communityName: ctx.communityName, id: flair.id });
    } catch (error) {
      if (isUniqueViolation(error)) return fail("CONFLICT", DUPLICATE);
      throw error;
    }
  });
}

/** Renames, recolours, retires or brings back a flair. */
export async function updateFlair(
  userId: string,
  communityId: string,
  flairId: string,
  input: unknown
): Promise<ServiceResult<InCommunity>> {
  const ctx = await requirePermission(userId, communityId, "canManageSettings", DENIED);
  if (isFail(ctx)) return ctx;
  const validated = UpdateFlairBodySchema.safeParse(input);
  if (!validated.success) return invalid(validated.error, "Flair could not be updated.");
  const flair = await findFlair(flairId, communityId);
  if ("ok" in flair) return flair;

  const data = validated.data;
  const message = data.active === false && flair.active ? "Flair retired." : data.active && !flair.active ? "Flair is back." : "Flair updated.";
  return guard("updateFlair", "Something went wrong while updating the flair.", async () => {
    try {
      await prisma.$transaction(async (tx) => {
        await tx.postFlair.update({ where: { id: flairId }, data });
        await writeModLog(tx, { communityId, moderatorId: userId, action: ModActionType.UPDATE_SETTINGS, details: { flairUpdated: flairId, ...data } });
      });
      return ok(message, { communityName: ctx.communityName });
    } catch (error) {
      if (isUniqueViolation(error)) return fail("CONFLICT", DUPLICATE);
      throw error;
    }
  });
}

/** Puts the flairs in the order given, first flair first. Refuses a list that isn't exactly the current flairs (#381). */
export async function reorderFlairs(userId: string, communityId: string, ids: string[]): Promise<ServiceResult<InCommunity>> {
  const ctx = await requirePermission(userId, communityId, "canManageSettings", DENIED);
  if (isFail(ctx)) return ctx;
  return guard("reorderFlairs", "Something went wrong while reordering flairs.", async () => {
    const saved = await prisma.$transaction(async (tx) => {
      await lockCommunityLists(tx, communityId);
      if (!isFullOrder(await tx.postFlair.findMany({ where: { communityId }, select: { id: true } }), ids)) return false;
      // updateMany: a flair deleted at this moment is skipped.
      for (const [index, id] of ids.entries()) await tx.postFlair.updateMany({ where: { id, communityId }, data: { displayOrder: index } });
      return true;
    });
    if (!saved) return fail("CONFLICT", "The flairs have changed. Check the list and try again.");
    return ok("Flairs reordered.", { communityName: ctx.communityName });
  });
}

/** Deletes a flair no post has ever carried; one in use can only be retired. */
export async function deleteFlair(userId: string, communityId: string, flairId: string): Promise<ServiceResult<InCommunity>> {
  const ctx = await requirePermission(userId, communityId, "canManageSettings", DENIED);
  if (isFail(ctx)) return ctx;
  const flair = await findFlair(flairId, communityId);
  if ("ok" in flair) return flair;

  return guard("deleteFlair", "Something went wrong while deleting the flair.", async () => {
    const deleted = await prisma.$transaction(async (tx) => {
      // Checked and deleted together, so a post can't pick it up in between.
      const { count } = await tx.postFlair.deleteMany({ where: { id: flairId, posts: { none: {} } } });
      if (count) {
        await writeModLog(tx, { communityId, moderatorId: userId, action: ModActionType.UPDATE_SETTINGS, details: { flairDeleted: flairId } });
      }
      return count > 0;
    });
    if (!deleted) return fail("CONFLICT", "Posts use this flair, so it can't be deleted. Retire it instead.");
    return ok("Flair deleted.", { communityName: ctx.communityName });
  });
}

/** Makes a flair required, or optional again, for new posts. */
export async function setFlairRequired(userId: string, communityId: string, required: boolean): Promise<ServiceResult<InCommunity>> {
  const ctx = await requirePermission(userId, communityId, "canManageSettings", DENIED);
  if (isFail(ctx)) return ctx;
  if (required && (await prisma.postFlair.count({ where: { communityId, active: true } })) === 0) {
    return fail("INVALID", "Add a flair before making flairs required.");
  }
  return guard("setFlairRequired", "Something went wrong while saving.", async () => {
    await prisma.$transaction(async (tx) => {
      await tx.community.update({ where: { id: communityId }, data: { flairRequired: required } });
      await writeModLog(tx, { communityId, moderatorId: userId, action: ModActionType.UPDATE_SETTINGS, details: { flairRequired: required } });
    });
    return ok(required ? "New posts now need a flair." : "Flairs are now optional.", { communityName: ctx.communityName });
  });
}
