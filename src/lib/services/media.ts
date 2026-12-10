import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { MediaStatus, MediaType, Prisma } from "@/generated/prisma/client";
import { checkRateLimit, uploadRateLimit } from "@/lib/rate-limit";
import { fail, guard, invalid, ok, type ServiceResult } from "@/lib/services/result";
import {
  ApplyProfileImagesSchema,
  CreateUploadSchema,
  MEDIA_RULES,
  UploadIdsSchema,
  checkMediaFile,
  isPurposeEnabled,
  type MediaPurpose,
} from "@/lib/validations/media";
import { MAX_IN_FLIGHT_UPLOADS, MEDIA_RETENTION, MediaNotConfiguredError, isMediaConfigured } from "@/lib/media/config";
import { displayUrl, sourceKey, variantKeys } from "@/lib/media/keys";
import { deleteRenditions, deleteUploads, headUpload, presignUpload } from "@/lib/media/storage";
import { enqueueProcessMedia } from "@/lib/media/queue";

/**
 * Upload lifecycle, as the client drives it:
 *
 *   1. createUpload     → Media row PENDING + presigned PUT URL (5 min)
 *   2. browser PUTs the file straight to the private upload bucket
 *   3. completeUpload   → size re-checked, row PROCESSING, job queued
 *   4. worker           → validates, re-encodes, row READY | FAILED
 *   5. getUploadStatuses polled until READY, then the id is attached to a
 *      post (attachPostImages) or applied to the profile.
 *
 * `userId` always comes from the session. Another user's upload is reported
 * as not found, never as forbidden, so ids can't be probed.
 */

export type UploadTicket = {
  id: string;
  uploadUrl: string;
  /** Headers the PUT must send exactly as given (they are signed). */
  headers: Record<string, string>;
  expiresIn: number;
};

export type UploadStatus = {
  id: string;
  status: "pending" | "processing" | "ready" | "failed";
  /** Display rendition, once ready. */
  url: string | null;
  width: number | null;
  height: number | null;
  error: string | null;
};

const IN_FLIGHT: MediaStatus[] = [MediaStatus.PENDING, MediaStatus.PROCESSING];

const unavailable = () => fail("INTERNAL", "Uploads aren't available right now. Please try again later.");

// ─── 1. Ticket ────────────────────────────────────────────────────────────────

export async function createUpload(userId: string, input: unknown): Promise<ServiceResult<UploadTicket>> {
  const parsed = CreateUploadSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Upload is not valid.");
  const { purpose, mimeType, size } = parsed.data;

  if (!isPurposeEnabled(purpose)) return fail("INVALID", "This kind of upload isn't available yet.");
  const problem = checkMediaFile(purpose, { type: mimeType, size });
  if (problem) return fail("INVALID", problem);
  if (!isMediaConfigured()) {
    console.error("createUpload failed", new MediaNotConfiguredError(["see .env.example"]));
    return unavailable();
  }

  const { success } = await checkRateLimit(uploadRateLimit, userId);
  if (!success) return fail("CONFLICT", "You're uploading too fast. Please wait a few minutes.");

  const inFlight = await prisma.media.count({ where: { userId, status: { in: IN_FLIGHT } } });
  if (inFlight >= MAX_IN_FLIGHT_UPLOADS) {
    return fail("CONFLICT", "Too many uploads in progress. Wait for them to finish first.");
  }

  return guard("createUpload", "Upload could not be started.", async () => {
    const id = randomUUID();
    const key = sourceKey(userId, id);
    const signed = await presignUpload(key, mimeType, size);
    await prisma.media.create({
      data: {
        id,
        userId,
        purpose,
        type: MEDIA_RULES[purpose].kind === "video" ? MediaType.VIDEO : MediaType.IMAGE,
        sourceKey: key,
        declaredMime: mimeType,
        declaredSize: size,
      },
    });
    return ok("Upload ready.", { id, uploadUrl: signed.url, headers: signed.headers, expiresIn: signed.expiresIn });
  });
}

// ─── 3. Complete ──────────────────────────────────────────────────────────────

export async function completeUpload(userId: string, mediaId: unknown): Promise<ServiceResult<UploadStatus>> {
  const ids = UploadIdsSchema.safeParse([mediaId]);
  if (!ids.success) return fail("NOT_FOUND", "Upload could not be found.");
  const id = ids.data[0];

  const media = await prisma.media.findFirst({ where: { id, userId }, select: STATUS_SELECT });
  if (!media) return fail("NOT_FOUND", "Upload could not be found.");
  // Idempotent: a retried request just reports where the upload is.
  if (media.status !== MediaStatus.PENDING) return ok("Upload received.", toStatus(media));

  return guard("completeUpload", "Upload could not be finished.", async () => {
    const head = await headUpload(media.sourceKey);
    if (!head) {
      console.warn(`completeUpload: ${id} has no object at ${media.sourceKey}`);
      return fail("INVALID", "The file didn't finish uploading. Please try again.");
    }

    const rule = MEDIA_RULES[media.purpose as MediaPurpose];
    if (head.size !== media.declaredSize || head.size > rule.maxBytes) {
      await deleteUploads([media.sourceKey]);
      const failed = await markFailed(id, "The uploaded file didn't match what was expected.");
      return ok("Upload rejected.", failed);
    }

    // Only one request moves it on, even if "complete" is sent twice at once.
    const moved = await prisma.media.updateMany({
      where: { id, status: MediaStatus.PENDING },
      data: { status: MediaStatus.PROCESSING },
    });
    if (moved.count === 1) {
      try {
        await enqueueProcessMedia(id);
      } catch (error) {
        // Let the client retry "complete" instead of leaving it stuck.
        await prisma.media.update({ where: { id }, data: { status: MediaStatus.PENDING } });
        throw error;
      }
    }
    const current = await prisma.media.findUniqueOrThrow({ where: { id }, select: STATUS_SELECT });
    return ok("Upload received.", toStatus(current));
  });
}

// ─── 5. Status ────────────────────────────────────────────────────────────────

const STATUS_SELECT = {
  id: true,
  status: true,
  purpose: true,
  sourceKey: true,
  declaredSize: true,
  variants: true,
  width: true,
  height: true,
  failureReason: true,
} satisfies Prisma.MediaSelect;

type StatusRow = Prisma.MediaGetPayload<{ select: typeof STATUS_SELECT }>;

function toStatus(m: StatusRow): UploadStatus {
  const ready = m.status === MediaStatus.READY;
  return {
    id: m.id,
    status: m.status.toLowerCase() as UploadStatus["status"],
    url: ready ? displayUrl(m.purpose as MediaPurpose, m.variants) : null,
    width: ready ? m.width : null,
    height: ready ? m.height : null,
    error: m.status === MediaStatus.FAILED ? (m.failureReason ?? "Upload failed.") : null,
  };
}

/** Batched, so a composer with 20 photos polls with one request. */
export async function getUploadStatuses(userId: string, mediaIds: unknown): Promise<ServiceResult<UploadStatus[]>> {
  const ids = UploadIdsSchema.safeParse(mediaIds);
  if (!ids.success) return invalid(ids.error, "Uploads could not be found.");
  const rows = await prisma.media.findMany({ where: { id: { in: ids.data }, userId }, select: STATUS_SELECT });
  return ok("Upload status.", rows.map(toStatus));
}

async function markFailed(id: string, reason: string): Promise<UploadStatus> {
  const row = await prisma.media.update({
    where: { id },
    data: { status: MediaStatus.FAILED, failureReason: reason, processedAt: new Date() },
    select: STATUS_SELECT,
  });
  return toStatus(row);
}

// ─── Using uploads ────────────────────────────────────────────────────────────

/** Thrown inside a transaction to roll it back with a user-facing message. */
export class MediaAttachError extends Error {}

/**
 * Attaches processed photos to a new post, in the given order. Runs inside
 * the post's transaction; conditional updates make sure an upload is used
 * once even if two posts race for it.
 */
export async function attachPostImages(tx: Prisma.TransactionClient, userId: string, postId: string, uploadIds: string[]) {
  const now = new Date();
  for (const [position, id] of uploadIds.entries()) {
    const { count } = await tx.media.updateMany({
      where: { id, userId, purpose: "POST_IMAGE", status: MediaStatus.READY, postId: null, attachedAt: null },
      data: { postId, position, attachedAt: now },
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

/**
 * Applies processed uploads as the user's avatar and/or banner. The previous
 * images this pipeline created are deleted; OAuth avatars (external URLs)
 * are simply replaced.
 */
export async function applyProfileImages(
  userId: string,
  input: unknown
): Promise<ServiceResult<{ image: string | null; bannerImageUrl: string | null }>> {
  const parsed = ApplyProfileImagesSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Images could not be saved.");
  const wanted: { id: string; purpose: "AVATAR" | "BANNER" }[] = [];
  if (parsed.data.avatarId) wanted.push({ id: parsed.data.avatarId, purpose: "AVATAR" });
  if (parsed.data.bannerId) wanted.push({ id: parsed.data.bannerId, purpose: "BANNER" });

  const rows = await prisma.media.findMany({
    where: { id: { in: wanted.map((w) => w.id) }, userId },
    select: { id: true, purpose: true, status: true, variants: true, attachedAt: true },
  });
  for (const w of wanted) {
    const row = rows.find((r) => r.id === w.id);
    if (!row || row.purpose !== w.purpose) return fail("NOT_FOUND", "Image could not be found.");
    if (row.status === MediaStatus.FAILED) return fail("INVALID", "That image couldn't be processed. Try another one.");
    if (row.status !== MediaStatus.READY) return fail("CONFLICT", "Your image is still processing. Try again in a moment.");
    if (row.attachedAt) return fail("CONFLICT", "That image was already used.");
  }

  return guard("applyProfileImages", "Images could not be saved.", async () => {
    const urlOf = (purpose: MediaPurpose, id?: string) => {
      const row = rows.find((r) => r.id === id);
      return row ? displayUrl(purpose, row.variants) : undefined;
    };
    const image = urlOf("AVATAR", parsed.data.avatarId);
    const bannerImageUrl = urlOf("BANNER", parsed.data.bannerId);
    if (image === null || bannerImageUrl === null) return unavailable();

    const purposes = wanted.map((w) => w.purpose);
    const now = new Date();
    const [user, replaced] = await prisma.$transaction(async (tx) => {
      // Older images of the same kind, to delete once the new ones are live.
      const old = await tx.media.findMany({
        where: { userId, purpose: { in: purposes }, attachedAt: { not: null }, id: { notIn: wanted.map((w) => w.id) } },
        select: { id: true, variants: true },
      });
      await tx.media.updateMany({ where: { id: { in: wanted.map((w) => w.id) } }, data: { attachedAt: now } });
      await tx.media.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
      const updated = await tx.user.update({
        where: { id: userId },
        data: { ...(image !== undefined && { image }), ...(bannerImageUrl !== undefined && { bannerImageUrl }) },
        select: { image: true, bannerImageUrl: true },
      });
      return [updated, old] as const;
    });

    // Storage isn't transactional: a failed delete only leaves an orphan.
    await deleteRenditions(replaced.flatMap((o) => variantKeys(o.variants))).catch((error) =>
      console.error("applyProfileImages: deleting old renditions failed", error)
    );
    return ok("Profile images updated.", user);
  });
}

// ─── Cleanup (run by the worker on a schedule) ───────────────────────────────

const CLEANUP_BATCH = 500;

/**
 * Removes uploads that were never finished, failed, got stuck, or were
 * processed but never used. Bounded per run; the schedule keeps it moving.
 */
export async function cleanupMedia(now = new Date()): Promise<number> {
  const before = (ms: number) => new Date(now.getTime() - ms);
  const stale = await prisma.media.findMany({
    where: {
      OR: [
        { status: MediaStatus.PENDING, uploadedAt: { lt: before(MEDIA_RETENTION.pendingMs) } },
        { status: MediaStatus.PROCESSING, uploadedAt: { lt: before(MEDIA_RETENTION.processingMs) } },
        { status: MediaStatus.FAILED, uploadedAt: { lt: before(MEDIA_RETENTION.failedMs) } },
        { status: MediaStatus.READY, attachedAt: null, uploadedAt: { lt: before(MEDIA_RETENTION.unattachedMs) } },
      ],
    },
    select: { id: true, sourceKey: true, variants: true },
    take: CLEANUP_BATCH,
  });
  if (!stale.length) return 0;

  // Objects first: if this fails, the rows stay and the next run retries.
  await deleteUploads(stale.map((m) => m.sourceKey).filter(Boolean));
  await deleteRenditions(stale.flatMap((m) => variantKeys(m.variants)));
  await prisma.media.deleteMany({ where: { id: { in: stale.map((m) => m.id) } } });
  return stale.length;
}
