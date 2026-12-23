import { COMMUNITY_RESTORE_DAYS } from "@aresocial/shared/communities";
import { RestoreCommunitySchema } from "@aresocial/shared/validations/community";
import { MediaAccess, ModActionType, NotificationType } from "@/generated/prisma/client";
import { requestMediaRelocation, restrictMedia } from "@/lib/media/access";
import { canUseGlobalModeratorTools } from "@/lib/moderation/global-moderator";
import { writeModLog } from "@/lib/moderation/guard";
import { prisma } from "@/lib/prisma";
import { signalUnread } from "@/lib/realtime/bus";
import { findNewOwner, handOverCommunity } from "@/lib/services/community-handover";
import { fail, guard, invalid, ok, type ServiceResult } from "@/lib/services/result";

/**
 * Deleted communities (#399), for the global moderators: the list, bringing
 * one back, and hiding the photos of those that can't come back any more.
 * Deleting itself is `deleteCommunity` in services/moderation.ts.
 */

const RESTORE_MS = COMMUNITY_RESTORE_DAYS * 86_400_000;
const LIST_LIMIT = 100;

/** Communities deleted before this can't be restored any more. */
const restoreCutoff = (now: Date) => new Date(now.getTime() - RESTORE_MS);

/** Deleted communities, latest first. */
export async function getDeletedCommunities(userId: string, now = new Date()) {
  if (!(await canUseGlobalModeratorTools(userId))) return fail("FORBIDDEN", "Only global moderators can see this.");
  const rows = await prisma.community.findMany({
    where: { isUserProfile: false, deletedAt: { not: null } },
    orderBy: { deletedAt: "desc" },
    take: LIST_LIMIT,
    select: {
      id: true,
      name: true,
      status: true,
      memberCount: true,
      deletedAt: true,
      deletedBy: { select: { id: true, username: true } },
    },
  });
  return ok(
    "",
    rows.map((c) => ({
      ...c,
      deletedAt: c.deletedAt!,
      restoreUntil: new Date(c.deletedAt!.getTime() + RESTORE_MS),
      canRestore: c.deletedAt! > restoreCutoff(now),
    }))
  );
}

export type DeletedCommunity = Extract<Awaited<ReturnType<typeof getDeletedCommunities>>, { ok: true }>["data"][number];

/**
 * Brings a deleted community back as it was, open or closed. When its owner's
 * account is gone or being deleted, a moderator or member takes over, as in
 * account deletion; with nobody left it can't come back.
 */
export async function restoreCommunity(userId: string, input: unknown, now = new Date()): Promise<ServiceResult> {
  if (!(await canUseGlobalModeratorTools(userId))) return fail("FORBIDDEN", "Only global moderators can restore a community.");
  const parsed = RestoreCommunitySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Give a reason for restoring the community.");
  const { communityId, reason } = parsed.data;

  let told: string[] = [];
  const result = await guard("restoreCommunity", "The community could not be restored. Please try again.", () =>
    prisma.$transaction(async (tx) => {
      // Two restores at once: the second waits here, then finds nothing deleted.
      await tx.$queryRaw`SELECT id FROM "Community" WHERE id = ${communityId}::uuid FOR UPDATE`;
      const community = await tx.community.findUnique({
        where: { id: communityId, isUserProfile: false, deletedAt: { not: null } },
        select: {
          name: true,
          ownerId: true,
          deletedAt: true,
          deletedById: true,
          owner: { select: { deletionScheduledAt: true, deletedAt: true } },
        },
      });
      if (!community) return fail("NOT_FOUND", "There's no deleted community to restore.");
      const { name, ownerId, owner, deletedAt, deletedById } = community;
      if (deletedAt! <= restoreCutoff(now)) {
        return fail("CONFLICT", `c/${name} was deleted more than ${COMMUNITY_RESTORE_DAYS} days ago and can't be restored.`);
      }

      const ownerLeft = owner.deletionScheduledAt !== null || owner.deletedAt !== null;
      const newOwner = ownerLeft ? await findNewOwner(ownerId, communityId, tx) : null;
      if (ownerLeft && !newOwner) {
        return fail("CONFLICT", `c/${name} can't be restored: its owner's account is gone and nobody else can take over.`);
      }

      await tx.community.update({ where: { id: communityId }, data: { deletedAt: null, deletedById: null } });
      await writeModLog(tx, {
        communityId,
        moderatorId: userId,
        action: ModActionType.RESTORE_COMMUNITY,
        details: { reason, deletedAt: deletedAt!.toISOString(), deletedById },
      });
      const promoted = newOwner
        ? await handOverCommunity(tx, { communityId, newOwnerId: newOwner.user.id, moderatorId: userId, details: { restored: true } })
        : [];
      // "c/… was deleted" isn't true any more.
      const alerts = { type: NotificationType.COMMUNITY_DELETED, communityId };
      const alerted = await tx.notification.findMany({ where: alerts, select: { userId: true } });
      told = [...new Set([...promoted, ...alerted.map((n) => n.userId)])];
      await tx.notification.deleteMany({ where: alerts });

      const takenOver = newOwner?.user.username ? ` u/${newOwner.user.username} is its new owner.` : "";
      return ok(`c/${name} is back.${takenOver}`);
    })
  );
  if (result.ok) await signalUnread(told);
  return result;
}

/**
 * The worker's daily "deleted-communities" job: once a community can't be
 * restored any more, only global moderators can see its photos, and the
 * files leave the public bucket, as for any removed post.
 */
export async function hideDeletedCommunityPhotos(now = new Date()): Promise<number> {
  const community = { deletedAt: { lte: restoreCutoff(now) } };
  const hidden = await restrictMedia(
    prisma,
    { OR: [{ post: { community } }, { comment: { post: { community } } }] },
    MediaAccess.ADMINS
  );
  requestMediaRelocation(hidden);
  return hidden;
}
