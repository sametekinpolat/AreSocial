import { CommunityStatus, ModActionType, type Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { writeModLog } from "@/lib/moderation/guard";
import { realCommunity } from "@/lib/queries/community-visibility";
import { notifyRole } from "@/lib/services/moderation-notices";
import { isBannedFrom, lockMembership, notBannedFrom } from "@/lib/services/community-access";

/**
 * Giving a community to someone else when its owner leaves: on account
 * deletion (#144), and when a deleted (#399) or closed (#409) community comes
 * back without its owner. An active community always has an owner who can act.
 */

type Db = Prisma.TransactionClient | typeof prisma;

export type NewOwner = { user: { id: string; username: string | null }; via: "moderator" | "member" };

/**
 * Everything that makes someone an owner, brings a community back or starts
 * an owner's account deletion takes this lock before it checks who is
 * leaving, so two of them can't cross (#409). One lock for all communities:
 * these are rare, and they can't deadlock on each other. Take it before
 * lockMembership; it is held until the transaction ends.
 */
export async function lockOwnership(tx: Prisma.TransactionClient) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('community-ownership'))`;
}

/** Their account is waiting for deletion, or already deleted: they can't be given a community or a role in one. */
export async function isLeaving(userId: string, db: Db = prisma): Promise<boolean> {
  return (await db.user.count({ where: { id: userId, deletionScheduledAt: { not: null } } })) > 0;
}

/**
 * Who has to take over before this community comes back: `null` when its
 * owner can still act, "nobody" when they can't and there is no one else.
 * Call lockOwnership first.
 */
export async function findReplacement(tx: Prisma.TransactionClient, communityId: string): Promise<NewOwner | "nobody" | null> {
  const { ownerId } = await tx.community.findUniqueOrThrow({ where: { id: communityId }, select: { ownerId: true } });
  if (!(await isLeaving(ownerId, tx))) return null;
  return (await findNewOwner(ownerId, communityId, tx)) ?? "nobody";
}

/**
 * Who takes over from the leaving owner: the longest-serving moderator, or
 * else the longest-standing member. Never someone who is leaving themselves
 * or is banned there (#401). `null` when nobody is left.
 */
export async function findNewOwner(leavingUserId: string, communityId: string, db: Db = prisma): Promise<NewOwner | null> {
  const where = {
    communityId,
    userId: { not: leavingUserId },
    user: { deletionScheduledAt: null, ...notBannedFrom(communityId) },
  };
  const select = { user: { select: { id: true, username: true } } };
  const moderator = await db.communityModerator.findFirst({
    where,
    orderBy: [{ assignedAt: "asc" }, { userId: "asc" }],
    select,
  });
  if (moderator) return { user: moderator.user, via: "moderator" };
  const member = await db.communityMember.findFirst({ where, orderBy: [{ joinedAt: "asc" }, { userId: "asc" }], select });
  return member && { user: member.user, via: "member" };
}

/** Makes them the owner with every moderator permission, logs it and tells them (#537). Returns who to pass to `signalUnread`. */
export async function handOverCommunity(
  tx: Prisma.TransactionClient,
  handOver: { communityId: string; newOwnerId: string; moderatorId: string; details: Record<string, unknown> }
): Promise<string[]> {
  const { communityId, newOwnerId, moderatorId, details } = handOver;
  const full = { canManageSettings: true, canManagePosts: true, canRestrictUsers: true };
  // Banned since they were picked: stop, and the next try picks someone else (#401).
  await lockMembership(tx, newOwnerId, communityId);
  if (await isBannedFrom(newOwnerId, communityId, tx)) throw new Error("The new owner was just banned.");
  await tx.community.update({ where: { id: communityId }, data: { ownerId: newOwnerId } });
  await tx.communityModerator.upsert({
    where: { userId_communityId: { userId: newOwnerId, communityId } },
    update: full,
    create: { userId: newOwnerId, communityId, ...full },
  });
  await writeModLog(tx, {
    communityId,
    moderatorId,
    action: ModActionType.TRANSFER_COMMUNITY_OWNERSHIP,
    targetUserId: newOwnerId,
    details,
  });
  return notifyRole(tx, { userId: newOwnerId, communityId, change: "OWNER_LEFT" });
}

/**
 * Gives every community the leaving user owns to the next person, or closes
 * it when nobody is left. Runs when they ask for the deletion, and again at
 * the final deletion for anything they still own (#409). A closed community
 * stays closed, also with a new owner. Returns who to pass to `signalUnread`.
 */
export async function handOverOwnedCommunities(tx: Prisma.TransactionClient, userId: string): Promise<string[]> {
  await lockOwnership(tx);
  const owned = await tx.community.findMany({
    where: { ownerId: userId, ...realCommunity },
    orderBy: { name: "asc" },
    select: { id: true, status: true },
  });
  const details = { reason: "account_deletion" };
  const told: string[] = [];
  for (const { id: communityId, status } of owned) {
    const next = await findNewOwner(userId, communityId, tx);
    if (next) {
      told.push(...(await handOverCommunity(tx, { communityId, newOwnerId: next.user.id, moderatorId: userId, details })));
    } else if (status !== CommunityStatus.CLOSED) {
      await tx.community.update({ where: { id: communityId }, data: { status: CommunityStatus.CLOSED } });
      await writeModLog(tx, { communityId, moderatorId: userId, action: ModActionType.CLOSE_COMMUNITY, details });
    }
  }
  return told;
}
