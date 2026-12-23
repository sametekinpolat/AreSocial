import { MediaAccess, type Prisma } from "@/generated/prisma/client";
import { isMediaConfigured } from "@/lib/media/config";

/**
 * Hiding media when the post or comment it belongs to is removed (#103).
 *
 * Prisma only, like post-images.ts, so the post and moderation services
 * don't load Redis, BullMQ or the S3 SDK at import time.
 *
 *   author deletes their post       → ADMINS
 *   community moderator removes it  → MODERATORS
 *   global moderator removes it     → ADMINS
 *
 * Access is only ever raised here, never lowered, so a later, weaker
 * removal can't re-expose media a global moderator restricted. The worker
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
export function removalAccess(ctx: { isGlobalModerator: boolean }): RestrictedAccess {
  return ctx.isGlobalModerator ? MediaAccess.ADMINS : MediaAccess.MODERATORS;
}

/**
 * Call after the removal committed, when restrictMedia changed something.
 * Best effort: the worker's one-minute sweep moves the files anyway.
 */
export function requestMediaRelocation(changed: number): void {
  if (!changed || !isMediaConfigured()) return;
  void import("@/lib/media/queue")
    .then((queue) => queue.enqueueRelocateMedia())
    .catch((error) => console.error("requestMediaRelocation failed", error));
}
