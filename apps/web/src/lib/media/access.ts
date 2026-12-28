import { MediaAccess, Prisma } from "@/generated/prisma/client";
import { isMediaConfigured } from "@/lib/media/config";

/**
 * Hiding media when the post or comment it belongs to is removed (#103).
 *
 * Prisma only, like post-images.ts, so the post and moderation services
 * don't load Redis, BullMQ or the S3 SDK at import time.
 *
 *   author deletes their post       → ADMINS
 *   the community removes it        → MODERATORS
 *   the AreSocial team removes it   → ADMINS
 *
 * restrictMedia only ever raises access, so a later, weaker removal can't
 * re-expose media the team restricted. Only a restore lowers it (#454, releaseMedia). The worker
 * then moves the renditions from the public bucket into the private vault
 * (see relocateMedia in services/media.ts).
 */

export type RestrictedAccess = Exclude<MediaAccess, "PUBLIC">;

const WEAKER: Record<RestrictedAccess, MediaAccess[]> = {
  MODERATORS: [MediaAccess.PUBLIC],
  ADMINS: [MediaAccess.PUBLIC, MediaAccess.MODERATORS],
};

/**
 * Raises the access level of a post's or comment's media, or of every post
 * and comment matched by `OR` (a whole account's, #144, or community's, #399). Run it inside the
 * removal's transaction.
 */
export async function restrictMedia(
  tx: Pick<Prisma.TransactionClient, "media">,
  owner: { postId: string } | { commentId: string } | { OR: Prisma.MediaWhereInput[] },
  access: RestrictedAccess
): Promise<number> {
  const { count } = await tx.media.updateMany({ where: { ...owner, access: { in: WEAKER[access] } }, data: { access } });
  return count;
}

/** The access level a removal by this moderator gives. */
export function removalAccess({ byTeam }: { byTeam: boolean }): RestrictedAccess {
  return byTeam ? MediaAccess.ADMINS : MediaAccess.MODERATORS;
}

/**
 * The opposite, for a restored post or comment (#454): its photos are public
 * again, except files on the blocked list. Run it inside the restore's transaction.
 */
export async function releaseMedia(
  tx: Pick<Prisma.TransactionClient, "$executeRaw">,
  owner: { postId: string } | { commentId: string }
): Promise<number> {
  const mine = "postId" in owner ? Prisma.sql`m."postId" = ${owner.postId}::uuid` : Prisma.sql`m."commentId" = ${owner.commentId}::uuid`;
  return tx.$executeRaw`
    UPDATE "Media" m SET "access" = 'PUBLIC'
    WHERE ${mine} AND m."access" <> 'PUBLIC'
      AND NOT EXISTS (SELECT 1 FROM "BlockedMediaHash" b WHERE b."sha256" = m."sha256")`;
}

/**
 * Call after the removal or restore committed, when it changed some media.
 * Best effort: the worker's one-minute sweep moves the files anyway.
 */
export function requestMediaRelocation(changed: number): void {
  if (!changed || !isMediaConfigured()) return;
  void import("@/lib/media/queue")
    .then((queue) => queue.enqueueRelocateMedia())
    .catch((error) => console.error("requestMediaRelocation failed", error));
}
