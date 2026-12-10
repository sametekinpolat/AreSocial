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
