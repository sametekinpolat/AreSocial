import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { MediaBucket, MediaStatus, MediaType, Prisma } from "@/generated/prisma/client";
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
import { displayUrl, mediaIdOfKey, sourceKey } from "@/lib/media/keys";
import { deleteRenditions, deleteUploads, headUpload, listObjects, presignUpload } from "@/lib/media/storage";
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
// Attaching photos to posts lives in src/lib/media/post-images.ts.

/**
 * Applies processed uploads as the user's avatar and/or banner. The previous
 * images this pipeline created are deleted (their objects through the
 * MediaDeletion outbox); OAuth avatars (external URLs) are simply replaced.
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
    const user = await prisma.$transaction(async (tx) => {
      await tx.media.updateMany({ where: { id: { in: wanted.map((w) => w.id) } }, data: { attachedAt: now } });
      // Older images of the same kind. The trigger queues their objects.
      await tx.media.deleteMany({
        where: { userId, purpose: { in: purposes }, attachedAt: { not: null }, id: { notIn: wanted.map((w) => w.id) } },
      });
      return tx.user.update({
        where: { id: userId },
        data: { ...(image !== undefined && { image }), ...(bannerImageUrl !== undefined && { bannerImageUrl }) },
        select: { image: true, bannerImageUrl: true },
      });
    });
    return ok("Profile images updated.", user);
  });
}

// ─── Storage lifecycle (run by the worker on a schedule) ─────────────────────
//
// Objects are never deleted next to a row delete. Deleting a Media row, by
// any path (cleanup below, a replaced avatar, or a cascade from a deleted
// user, post, comment or community), makes a database trigger queue its
// keys in MediaDeletion inside the same transaction. purgeDeletedMedia then
// deletes those objects; reconcileMediaStorage catches anything that still
// slips through (a crash between a write and its row update, manual edits).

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
    select: { id: true },
    take: CLEANUP_BATCH,
  });
  if (!stale.length) return 0;
  const { count } = await prisma.media.deleteMany({ where: { id: { in: stale.map((m) => m.id) } } });
  return count;
}

const PURGE_BATCH = 1000;
const PURGE_MAX_BATCHES = 20;

/**
 * Deletes the objects queued in MediaDeletion, oldest first. A key is only
 * dropped from the queue after the store confirmed the delete, so a storage
 * outage just makes the next run retry. Deleting a missing key succeeds.
 */
export async function purgeDeletedMedia(): Promise<number> {
  let purged = 0;
  for (let i = 0; i < PURGE_MAX_BATCHES; i++) {
    const batch = await prisma.mediaDeletion.findMany({
      orderBy: { id: "asc" },
      take: PURGE_BATCH,
      select: { id: true, bucket: true, key: true },
    });
    if (!batch.length) break;
    await deleteUploads(batch.filter((d) => d.bucket === MediaBucket.UPLOAD).map((d) => d.key));
    await deleteRenditions(batch.filter((d) => d.bucket === MediaBucket.MEDIA).map((d) => d.key));
    await prisma.mediaDeletion.deleteMany({ where: { id: { in: batch.map((d) => d.id) } } });
    purged += batch.length;
    if (batch.length < PURGE_BATCH) break;
  }
  return purged;
}

/**
 * Finds objects in both buckets whose Media row no longer exists and deletes
 * them. Only keys in the layout of src/lib/media/keys.ts are considered, and
 * only once older than MEDIA_RETENTION.orphanGraceMs. Runs daily; it lists
 * whole buckets, so see docs/media/README.md before buckets get very large.
 */
export async function reconcileMediaStorage(now = new Date()): Promise<{ scanned: number; deleted: number }> {
  const cutoff = now.getTime() - MEDIA_RETENTION.orphanGraceMs;
  let scanned = 0;
  let deleted = 0;

  for (const bucket of ["upload", "media"] as const) {
    for await (const page of listObjects(bucket)) {
      scanned += page.length;
      const candidates = page.flatMap((o) => {
        const mediaId = mediaIdOfKey(bucket, o.key);
        const oldEnough = o.lastModified !== null && o.lastModified.getTime() < cutoff;
        return mediaId && oldEnough ? [{ key: o.key, mediaId }] : [];
      });
      if (!candidates.length) continue;

      const ids = [...new Set(candidates.map((c) => c.mediaId))];
      const known = await prisma.media.findMany({ where: { id: { in: ids } }, select: { id: true } });
      const alive = new Set(known.map((m) => m.id));
      const orphans = candidates.filter((c) => !alive.has(c.mediaId)).map((c) => c.key);
      if (!orphans.length) continue;

      await (bucket === "upload" ? deleteUploads(orphans) : deleteRenditions(orphans));
      deleted += orphans.length;
    }
  }
  if (deleted) console.warn(`reconcileMediaStorage: deleted ${deleted} orphaned objects`);
  return { scanned, deleted };
}
