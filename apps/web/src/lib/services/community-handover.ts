import { ModActionType, type Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { writeModLog } from "@/lib/moderation/guard";
import { notifyRole } from "@/lib/services/moderation-notices";
import { isBannedFrom, lockMembership, notBannedFrom } from "@/lib/services/community-access";

/**
 * Giving a community to someone else when its owner leaves: on account
 * deletion (#144), and when a deleted community comes back without its
 * owner (#399).
 */

type Db = Prisma.TransactionClient | typeof prisma;

export type NewOwner = { user: { id: string; username: string | null }; via: "moderator" | "member" };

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
