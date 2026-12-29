import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { displayName, handleLabel } from "@/lib/format";
import { fail, guard, invalid, isUniqueViolation, ok, type ServiceResult } from "@/lib/services/result";
import { BLOCK_LIMITS, BlockTargetSchema } from "@aresocial/shared/validations/blocks";

/**
 * User blocking (#89). A block works both ways: neither user sees the
 * other's posts, comments, profile or notifications, and they can't reply
 * to or message each other. Only the blocker can undo it, and the blocked
 * user isn't told. `blockerId` always comes from the caller's session,
 * never from the request.
 */

/** Users with no block either way between them and `viewerId`. */
export function noBlockWith(viewerId: string) {
  return {
    blocksReceived: { none: { blockerId: viewerId } },
    blocksInitiated: { none: { blockedId: viewerId } },
  } satisfies Prisma.UserWhereInput;
}

export type BlockedUser = {
  id: string;
  /** For the profile link; null for accounts that never picked one. */
  username: string | null;
  /** How the user is shown ("ada"). */
  handle: string;
  name: string | null;
  image: string | null;
  blockedAt: string;
};

export async function blockUser(blockerId: string, input: { userId: unknown }): Promise<ServiceResult> {
  const parsed = BlockTargetSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "That user doesn't exist.");
  const { userId } = parsed.data;
  if (userId === blockerId) return fail("INVALID", "You can't block yourself.");

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, username: true, name: true },
  });
  if (!target) return fail("NOT_FOUND", "That user doesn't exist.");
  const handle = handleLabel(displayName(target, "user"), target.username);

  return guard("blockUser", "Couldn't block this user. Please try again.", async () => {
    try {
      await prisma.userBlock.create({ data: { blockerId, blockedId: userId } });
    } catch (error) {
      // Blocking twice does nothing.
      if (!isUniqueViolation(error)) throw error;
    }
    return ok(`Blocked ${handle}`);
  });
}

export async function unblockUser(blockerId: string, input: { userId: unknown }): Promise<ServiceResult> {
  const parsed = BlockTargetSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "That user doesn't exist.");

  return guard("unblockUser", "Couldn't unblock this user. Please try again.", async () => {
    // Unblocking someone who isn't blocked does nothing.
    await prisma.userBlock.deleteMany({ where: { blockerId, blockedId: parsed.data.userId } });
    return ok("Unblocked");
  });
}

/** The people `blockerId` has blocked, newest first. */
export async function listBlockedUsers(blockerId: string): Promise<BlockedUser[]> {
  const rows = await prisma.userBlock.findMany({
    where: { blockerId },
    orderBy: { createdAt: "desc" },
    take: BLOCK_LIMITS.listMax,
    select: {
      createdAt: true,
      blocked: { select: { id: true, username: true, name: true, image: true } },
    },
  });
  return rows.map(({ createdAt, blocked }) => ({
    id: blocked.id,
    username: blocked.username,
    handle: displayName(blocked, "user"),
    name: blocked.name,
    image: blocked.image,
    blockedAt: createdAt.toISOString(),
  }));
}

/**
 * Whether either user blocked the other. Every way for one user to reach
 * another (replies, direct messages #59) checks this first.
 */
export async function isBlockedBetween(a: string, b: string, db: Prisma.TransactionClient = prisma): Promise<boolean> {
  if (a === b) return false;
  const row = await db.userBlock.findFirst({
    where: {
      OR: [
        { blockerId: a, blockedId: b },
        { blockerId: b, blockedId: a },
      ],
    },
    select: { blockerId: true },
  });
  return row !== null;
}

/** Whether `userId` blocked the viewer; always false for guests. */
export async function isBlockedBy(viewerId: string | null, userId: string): Promise<boolean> {
  return hasBlocked(userId, viewerId ?? "");
}

/** Whether `viewerId` has blocked `userId`; always false for guests. */
export async function hasBlocked(viewerId: string | null, userId: string): Promise<boolean> {
  if (!viewerId || !userId || viewerId === userId) return false;
  const row = await prisma.userBlock.findUnique({
    where: { blockerId_blockedId: { blockerId: viewerId, blockedId: userId } },
    select: { blockerId: true },
  });
  return row !== null;
}
