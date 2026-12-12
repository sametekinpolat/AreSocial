import { prisma } from "@/lib/prisma";
import { MediaStatus, type Prisma } from "@/generated/prisma/client";

/**
 * Attaching processed uploads to posts. Kept apart from services/media.ts on
 * purpose: it needs only Prisma, so the post service (and scripts that import
 * it, like the e2e seed) never load Redis, BullMQ or the S3 SDK. Importing
 * the rate limiter opens a Redis connection, which keeps short-lived scripts
 * from exiting.
 */

/** Thrown inside a transaction to roll it back with a user-facing message. */
export class MediaAttachError extends Error {}

/**
 * Attaches processed photos to a new post, in the given order, with their
 * captions (`captions[i]` belongs to `uploadIds[i]`; blank means none).
 * Runs inside the post's transaction; conditional updates make sure an
 * upload is used once even if two posts race for it.
 */
export async function attachPostImages(
  tx: Prisma.TransactionClient,
  userId: string,
  postId: string,
  uploadIds: string[],
  captions: string[] = []
) {
  const now = new Date();
  for (const [position, id] of uploadIds.entries()) {
    const { count } = await tx.media.updateMany({
      where: { id, userId, purpose: "POST_IMAGE", status: MediaStatus.READY, postId: null, attachedAt: null },
      data: { postId, position, attachedAt: now, caption: captions[position] || null },
    });
    if (count !== 1) throw new MediaAttachError("A photo is still uploading or is no longer available. Remove it and try again.");
  }
}

/**
 * Makes `uploadIds` the post's photos, in that order, when a post is edited.
 * Photos it already has are reordered and get their new caption; new uploads
 * are attached like on a new post; photos left out are deleted, which turns
 * them into MediaEvidence (kept, moved to the vault) through the deletion
 * trigger, so nothing an author removes disappears untraceably.
 */
export async function replacePostImages(
  tx: Prisma.TransactionClient,
  userId: string,
  postId: string,
  uploadIds: string[],
  captions: string[] = []
) {
  const current = await tx.media.findMany({ where: { postId, purpose: "POST_IMAGE" }, select: { id: true } });
  const kept = new Set(current.map((m) => m.id));
  const now = new Date();
  for (const [position, id] of uploadIds.entries()) {
    const caption = captions[position] || null;
    if (kept.has(id)) {
      await tx.media.update({ where: { id }, data: { position, caption } });
      continue;
    }
    const { count } = await tx.media.updateMany({
      where: { id, userId, purpose: "POST_IMAGE", status: MediaStatus.READY, postId: null, attachedAt: null },
      data: { postId, position, attachedAt: now, caption },
    });
    if (count !== 1) throw new MediaAttachError("A photo is still uploading or is no longer available. Remove it and try again.");
  }
  await removePostImages(tx, postId, uploadIds);
}

/** Deletes the post's photos except `keep` (they become evidence, see replacePostImages). */
export async function removePostImages(tx: Prisma.TransactionClient, postId: string, keep: string[] = []) {
  await tx.media.deleteMany({ where: { postId, purpose: "POST_IMAGE", id: { notIn: keep } } });
}

/** Friendly pre-check before the post transaction starts. */
export async function checkPostImages(userId: string, uploadIds: string[]): Promise<string | null> {
  const rows = await prisma.media.findMany({
    where: { id: { in: uploadIds }, userId, purpose: "POST_IMAGE" },
    select: { status: true, postId: true, attachedAt: true },
  });
  if (rows.length !== uploadIds.length) return "A photo could not be found. Remove it and try again.";
  if (rows.some((r) => r.status === MediaStatus.FAILED)) return "A photo failed to upload. Remove it and try again.";
  if (rows.some((r) => r.status !== MediaStatus.READY)) return "Your photos are still uploading. Try again in a moment.";
  if (rows.some((r) => r.postId || r.attachedAt)) return "A photo is already used in another post.";
  return null;
}
