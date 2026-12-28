import { originRow } from "@/lib/services/content-origin";
import { randomUUID } from "node:crypto";
import type { UploadStatus, UploadTicket } from "@aresocial/shared/api";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { MediaAccess, MediaBucket, MediaStatus, MediaType, Prisma } from "@/generated/prisma/client";
import { checkRateLimit, uploadRateLimit } from "@/lib/rate-limit";
import { fail, guard, invalid, ok, type ServiceResult } from "@/lib/services/result";
import {
  ApplyProfileImagesSchema,
  CreateUploadSchema,
  MEDIA_RULES,
  UploadIdsSchema,
  checkMediaFile,
  type MediaPurpose,
} from "@aresocial/shared/validations/media";
import {
  MAX_IN_FLIGHT_UPLOADS,
  MEDIA_RETENTION,
  MediaNotConfiguredError,
  evidenceRetentionDays,
  formatBytes,
  mediaQuota,
  isMediaConfigured,
} from "@/lib/media/config";
import { displayUrl, displayVariant, mediaIdOfKey, sourceKey, variantKeys } from "@/lib/media/keys";
import {
  deleteUploads,
  headUpload,
  listObjects,
  moveObjects,
  pingStorage,
  presignGet,
  presignUpload,
  tryDeleteObjects,
  type BucketKind,
} from "@/lib/media/storage";
import { getModerationContext } from "@/lib/moderation/permissions";
import { enqueueProcessMedia } from "@/lib/media/queue";
import { recordEvidenceAccess } from "@/lib/services/evidence";
import { uploadSwitchRefusal } from "@/lib/services/upload-switches";

const DAY_MS = 24 * 60 * 60 * 1000;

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

// Shared with the app, which calls these through `/api/v1/media/uploads` (#180).
export type { UploadStatus, UploadTicket } from "@aresocial/shared/api";

const IN_FLIGHT: MediaStatus[] = [MediaStatus.PENDING, MediaStatus.PROCESSING];

const unavailable = () => fail("INTERNAL", "Uploads aren't available right now. Please try again later.");

// ─── 1. Ticket ────────────────────────────────────────────────────────────────

export async function createUpload(userId: string, input: unknown): Promise<ServiceResult<UploadTicket>> {
  const parsed = CreateUploadSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Upload is not valid.");
  const { purpose, mimeType, size } = parsed.data;

  const problem = checkMediaFile(purpose, { type: mimeType, size });
  if (problem) return fail("INVALID", problem);
  if (!isMediaConfigured()) {
    console.error("createUpload failed", new MediaNotConfiguredError(["see .env.example"]));
    return unavailable();
  }

  // Runtime switch (#331). Only new tickets are refused: uploads under way may finish.
  const paused = await uploadSwitchRefusal(purpose);
  if (paused) return paused;

  const { success } = await checkRateLimit(uploadRateLimit, userId);
  if (!success) return fail("RATE_LIMITED", "You're uploading too fast. Please wait a few minutes.");

  const inFlight = await prisma.media.count({ where: { userId, status: { in: IN_FLIGHT } } });
  if (inFlight >= MAX_IN_FLIGHT_UPLOADS) {
    return fail("CONFLICT", "Too many uploads in progress. Wait for them to finish first.");
  }
  const overQuota = await checkUploadQuota(userId, size);
  if (overQuota) return fail("CONFLICT", overQuota);

  return guard("createUpload", "Upload could not be started.", async () => {
    const id = randomUUID();
    const key = sourceKey(userId, id);
    const signed = await presignUpload(key, mimeType, size);
    await prisma.$transaction([
      prisma.media.create({
        data: {
          id,
          userId,
          purpose,
          type: MEDIA_RULES[purpose].kind === "video" ? MediaType.VIDEO : MediaType.IMAGE,
          sourceKey: key,
          declaredMime: mimeType,
          declaredSize: size,
        },
      }),
      originRow("MEDIA_UPLOAD", id, userId),
    ]);
    return ok("Upload ready.", { id, uploadUrl: signed.url, headers: signed.headers, expiresIn: signed.expiresIn });
  });
}

/**
 * Storage and daily limits (mediaQuota). Stored = processed renditions
 * plus uploads still in progress (counted at their declared size).
 * Returns a message when `size` more bytes would go over a limit.
 */
async function checkUploadQuota(userId: string, size: number): Promise<string | null> {
  const quota = mediaQuota();
  const since = new Date(Date.now() - DAY_MS);
  const [stored, inFlight, today] = await Promise.all([
    prisma.media.aggregate({ where: { userId, status: MediaStatus.READY }, _sum: { storedBytes: true } }),
    prisma.media.aggregate({ where: { userId, status: { in: IN_FLIGHT } }, _sum: { declaredSize: true } }),
    prisma.media.aggregate({ where: { userId, uploadedAt: { gte: since } }, _count: true, _sum: { declaredSize: true } }),
  ]);
  const used = (stored._sum.storedBytes ?? 0) + (inFlight._sum.declaredSize ?? 0);
  if (used + size > quota.storageBytes) {
    return `You've used your ${formatBytes(quota.storageBytes)} of storage. Delete some posts with photos to free up space.`;
  }
  if (today._count >= quota.dailyUploads || (today._sum.declaredSize ?? 0) + size > quota.dailyBytes) {
    return "You've reached today's upload limit. Please try again tomorrow.";
  }
  return null;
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

  return guard("completeUpload", "Upload could not be finished. Please try again.", async () => {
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

// ─── Seeing hidden media ──────────────────────────────────────────────────────

export type HiddenMediaItem = {
  id: string;
  /** Short-lived signed URL (see PRIVATE_URL_TTL_SECONDS). */
  url: string;
  width: number;
  height: number;
  alt: string | null;
  access: MediaAccess;
};

/** May this viewer see media at this access level? */
function canSee(access: MediaAccess, ctx: { canManagePosts: boolean; isGlobalModerator: boolean }): boolean {
  if (access === MediaAccess.ADMINS) return ctx.isGlobalModerator;
  return ctx.canManagePosts;
}

/**
 * The photos of a removed or deleted post, for its moderators. Community
 * moderators with post permissions see MODERATORS media; ADMINS media
 * (author-deleted, or removed by a global moderator) is counted but only
 * shown to global moderators. Anyone else gets "not found".
 */
export async function getRemovedPostMedia(
  userId: string,
  postId: string
): Promise<ServiceResult<{ items: HiddenMediaItem[]; withheld: number }>> {
  if (!z.uuid().safeParse(postId).success) return fail("NOT_FOUND", "Post not found.");
  const post = await prisma.post.findUnique({ where: { id: postId }, select: { communityId: true } });
  if (!post) return fail("NOT_FOUND", "Post not found.");
  const ctx = await getModerationContext(userId, post.communityId);
  if (!ctx.canManagePosts) return fail("NOT_FOUND", "Post not found.");

  return guard("getRemovedPostMedia", "Photos could not be loaded.", async () => {
    const media = await prisma.media.findMany({
      where: { postId, status: MediaStatus.READY },
      orderBy: { position: "asc" },
      select: { id: true, purpose: true, variants: true, altText: true, access: true, location: true },
    });
    const visible = media.filter((m) => canSee(m.access, ctx));
    // Admin-only photos are evidence-grade: a global moderator seeing them is logged first (#103).
    const adminOnly = visible.filter((m) => m.access === MediaAccess.ADMINS);
    if (adminOnly.length) {
      await recordEvidenceAccess(prisma, userId, {
        action: "VIEW_REMOVED_MEDIA",
        targetPostId: postId,
        details: { mediaIds: adminOnly.map((m) => m.id) },
      });
    }
    const items = await Promise.all(
      visible.flatMap((m) => {
        const variant = displayVariant(m.purpose as MediaPurpose, m.variants);
        if (!variant) return [];
        return [
          presignGet(m.location as BucketKind, variant.key).then((url) => ({
            id: m.id,
            url,
            width: variant.width,
            height: variant.height,
            alt: m.altText,
            access: m.access,
          })),
        ];
      })
    );
    return ok("Photos loaded.", { items, withheld: media.length - visible.length });
  });
}

// ─── Storage lifecycle (run by the worker on a schedule) ─────────────────────
//
// Evidence search, legal holds and the blocked-file list are in
// services/evidence.ts.
//
// Objects are never deleted next to a row delete. Deleting a Media row, by
// any path (cleanup below, a replaced avatar, or a cascade from a deleted
// user, post, comment or community), fires a database trigger in the same
// transaction:
//
//   - never put to use  → its keys go to the MediaDeletion outbox, and
//                         purgeDeletedMedia deletes the objects;
//   - put to use        → a MediaEvidence row; archiveEvidence moves its
//                         renditions into the vault, and expireEvidence
//                         erases them once the retention period ends.
//
// Separately, relocateMedia keeps renditions in the bucket their access level
// asks for, and reconcileMediaStorage catches anything that still slips
// through (a crash between a write and its row update, manual edits).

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

const MOVE_BATCH = 100;
/** After this many failures in a row, check whether the storage answers at all. */
const FAILURES_BEFORE_PING = 5;

export type MoveResult = { moved: number; failed: number };

/**
 * Moves each row's files. One that fails is logged and marked, so the next
 * run tries it after the others (#476). The run stops early only when the
 * storage is down, and never throws for a single row: a bad file would add a
 * failed job every minute.
 */
async function moveEach<T extends { id: string }>(
  job: string,
  rows: T[],
  move: (row: T) => Promise<void>,
  markFailed: (row: T) => Promise<unknown>
): Promise<MoveResult> {
  let moved = 0;
  let failed = 0;
  let inARow = 0;
  for (const row of rows) {
    try {
      await move(row);
      moved += 1;
      inARow = 0;
    } catch (error) {
      console.error(`${job}: ${row.id} couldn't be moved`, error);
      await markFailed(row);
      failed += 1;
      inARow += 1;
      if (inARow % FAILURES_BEFORE_PING === 0 && !(await pingStorage())) break;
    }
  }
  return { moved, failed };
}

/** Rows that haven't failed first, then the ones that failed longest ago. */
const FAILED_LAST = { moveFailedAt: { sort: "asc", nulls: "first" } } as const;

/**
 * Moves renditions so they sit where their access level says: PUBLIC in the
 * public media bucket, anything else in the private vault. Runs every
 * minute and right after a removal (requestMediaRelocation).
 */
export async function relocateMedia(): Promise<MoveResult> {
  const rows = await prisma.media.findMany({
    where: {
      status: MediaStatus.READY,
      OR: [
        { access: MediaAccess.PUBLIC, location: MediaBucket.VAULT },
        { access: { not: MediaAccess.PUBLIC }, location: MediaBucket.MEDIA },
      ],
    },
    orderBy: [FAILED_LAST, { uploadedAt: "asc" }],
    select: { id: true, variants: true, access: true, location: true },
    take: MOVE_BATCH,
  });
  return moveEach(
    "relocateMedia",
    rows,
    async (m) => {
      const to = m.access === MediaAccess.PUBLIC ? MediaBucket.MEDIA : MediaBucket.VAULT;
      const missing = await moveObjects(variantKeys(m.variants), m.location as BucketKind, to);
      if (missing.length) console.warn(`relocateMedia: ${m.id} is missing ${missing.join(", ")}`);
      // Conditional: if access flipped back meanwhile, the next run moves it again.
      await prisma.media.updateMany({ where: { id: m.id, location: m.location }, data: { location: to, moveFailedAt: null } });
    },
    // Conditional too: another run may have moved it meanwhile.
    (m) => prisma.media.updateMany({ where: { id: m.id, location: m.location }, data: { moveFailedAt: new Date() } })
  );
}

/** Moves the renditions of newly deleted, used media into the vault. */
export async function archiveEvidence(): Promise<MoveResult> {
  const rows = await prisma.mediaEvidence.findMany({
    where: { archivedAt: null },
    orderBy: [FAILED_LAST, { deletedAt: "asc" }],
    select: { id: true, variants: true, location: true },
    take: MOVE_BATCH,
  });
  return moveEach(
    "archiveEvidence",
    rows,
    async (e) => {
      if (e.location !== MediaBucket.VAULT) {
        const missing = await moveObjects(variantKeys(e.variants), e.location as BucketKind, MediaBucket.VAULT);
        if (missing.length) console.warn(`archiveEvidence: ${e.id} is missing ${missing.join(", ")}`);
      }
      await prisma.mediaEvidence.update({
        where: { id: e.id },
        data: { location: MediaBucket.VAULT, archivedAt: new Date(), moveFailedAt: null },
      });
    },
    (e) => prisma.mediaEvidence.updateMany({ where: { id: e.id, archivedAt: null }, data: { moveFailedAt: new Date() } })
  );
}

/**
 * Erases evidence, and the deleted accounts it pointed at, once older than
 * the retention period and not on legal hold. Evidence objects go through
 * the MediaDeletion outbox, in the same transaction as the row.
 */
export async function expireEvidence(now = new Date()): Promise<{ evidence: number; accounts: number }> {
  const cutoff = new Date(now.getTime() - evidenceRetentionDays() * DAY_MS);
  const expired = await prisma.mediaEvidence.findMany({
    where: { deletedAt: { lt: cutoff }, legalHold: false, archivedAt: { not: null } },
    select: { id: true, variants: true },
    take: CLEANUP_BATCH,
  });
  if (expired.length) {
    await prisma.$transaction([
      prisma.mediaDeletion.createMany({
        data: expired.flatMap((e) => variantKeys(e.variants).map((key) => ({ bucket: MediaBucket.VAULT, key }))),
        skipDuplicates: true,
      }),
      prisma.mediaEvidence.deleteMany({ where: { id: { in: expired.map((e) => e.id) } } }),
    ]);
  }

  // An account record stays while any evidence from it is kept.
  const stillNeeded = await prisma.mediaEvidence.findMany({ distinct: ["userId"], select: { userId: true } });
  const { count: accounts } = await prisma.deletedAccount.deleteMany({
    where: { deletedAt: { lt: cutoff }, legalHold: false, id: { notIn: stillNeeded.map((e) => e.userId) } },
  });
  return { evidence: expired.length, accounts };
}

const PURGE_BATCH = 1000;
const PURGE_MAX_BATCHES = 20;

/**
 * Deletes the objects queued in MediaDeletion, oldest first. A key is only
 * dropped from the queue after the store confirmed the delete, so the next
 * run retries the rest. Deleting a missing key succeeds. Files that fail
 * don't hold up the ones after them, nor does one bucket the others (#476).
 */
export async function purgeDeletedMedia(): Promise<{ purged: number; failed: number }> {
  let purged = 0;
  let failed = 0;
  let after = BigInt(0);
  /** Buckets whose whole request failed: left for the next run. */
  const down = new Map<MediaBucket, unknown>();
  for (let i = 0; i < PURGE_MAX_BATCHES; i++) {
    const batch = await prisma.mediaDeletion.findMany({
      where: { id: { gt: after }, bucket: { notIn: [...down.keys()] } },
      orderBy: { id: "asc" },
      take: PURGE_BATCH,
      select: { id: true, bucket: true, key: true },
    });
    if (!batch.length) break;
    after = batch[batch.length - 1].id;

    const done: bigint[] = [];
    for (const kind of [MediaBucket.UPLOAD, MediaBucket.MEDIA, MediaBucket.VAULT] as const) {
      const queued = batch.filter((d) => d.bucket === kind);
      if (!queued.length) continue;
      try {
        const kept = new Set(await tryDeleteObjects(kind, queued.map((d) => d.key)));
        done.push(...queued.filter((d) => !kept.has(d.key)).map((d) => d.id));
        failed += kept.size;
      } catch (error) {
        console.error(`purgeDeletedMedia: the ${kind} bucket failed`, error);
        down.set(kind, error);
      }
    }
    await prisma.mediaDeletion.deleteMany({ where: { id: { in: done } } });
    purged += done.length;
    if (batch.length < PURGE_BATCH) break;
  }
  for (const error of down.values()) throw error;
  return { purged, failed };
}

/**
 * The "purge" job: evidence leaves the public bucket first, then queued
 * objects are deleted, also when archiving failed (#476).
 */
export async function archiveAndPurge() {
  const [archived] = await Promise.allSettled([archiveEvidence()]);
  if (archived.status === "rejected") console.error("archiveEvidence failed", archived.reason);
  const purged = await purgeDeletedMedia();
  if (archived.status === "rejected") throw archived.reason;
  return { archived: archived.value, purged };
}

/**
 * Finds objects whose owner no longer exists and deletes them: uploads and
 * public renditions with no Media row, vault objects with neither a Media
 * nor a MediaEvidence row. Only keys in the layout of src/lib/media/keys.ts
 * are considered, and only once older than MEDIA_RETENTION.orphanGraceMs.
 * Runs daily; it lists whole buckets, so see docs/media/README.md before
 * buckets get very large.
 *
 * Also finds hidden media and evidence recorded as in the vault that still
 * have a file in the public bucket (#476). It only corrects the record:
 * relocateMedia and archiveEvidence then move the file within a minute, and
 * delete the public one once the vault has a copy.
 */
export async function reconcileMediaStorage(
  now = new Date()
): Promise<{ scanned: number; deleted: number; failed: number; leftInPublic: number }> {
  const cutoff = now.getTime() - MEDIA_RETENTION.orphanGraceMs;
  let scanned = 0;
  let deleted = 0;
  let failed = 0;
  let leftInPublic = 0;

  for (const bucket of [MediaBucket.UPLOAD, MediaBucket.MEDIA, MediaBucket.VAULT] as const) {
    for await (const page of listObjects(bucket)) {
      scanned += page.length;
      const candidates = page.flatMap((o) => {
        const mediaId = mediaIdOfKey(bucket, o.key);
        const oldEnough = o.lastModified !== null && o.lastModified.getTime() < cutoff;
        return mediaId && oldEnough ? [{ key: o.key, mediaId }] : [];
      });
      if (!candidates.length) continue;

      const ids = [...new Set(candidates.map((c) => c.mediaId))];
      if (bucket === MediaBucket.MEDIA) {
        const [media, evidence] = await Promise.all([
          prisma.media.updateMany({
            where: { id: { in: ids }, status: MediaStatus.READY, access: { not: MediaAccess.PUBLIC }, location: MediaBucket.VAULT },
            data: { location: MediaBucket.MEDIA },
          }),
          prisma.mediaEvidence.updateMany({
            where: { id: { in: ids }, archivedAt: { not: null } },
            data: { location: MediaBucket.MEDIA, archivedAt: null },
          }),
        ]);
        leftInPublic += media.count + evidence.count;
      }
      const [rows, evidence] = await Promise.all([
        prisma.media.findMany({ where: { id: { in: ids } }, select: { id: true } }),
        bucket === MediaBucket.UPLOAD ? [] : prisma.mediaEvidence.findMany({ where: { id: { in: ids } }, select: { id: true } }),
      ]);
      const alive = new Set([...rows, ...evidence].map((m) => m.id));
      const orphans = candidates.filter((c) => !alive.has(c.mediaId)).map((c) => c.key);
      if (!orphans.length) continue;

      try {
        const kept = await tryDeleteObjects(bucket, orphans);
        failed += kept.length;
        deleted += orphans.length - kept.length;
      } catch (error) {
        console.error(`reconcileMediaStorage: couldn't delete ${orphans.length} ${bucket} objects`, error);
        failed += orphans.length;
      }
    }
  }
  if (deleted) console.warn(`reconcileMediaStorage: deleted ${deleted} orphaned objects`);
  if (leftInPublic) console.warn(`reconcileMediaStorage: ${leftInPublic} hidden items still had files in the public bucket`);
  return { scanned, deleted, failed, leftInPublic };
}
