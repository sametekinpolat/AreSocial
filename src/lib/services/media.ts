import { randomUUID } from "node:crypto";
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
  isPurposeEnabled,
  type MediaPurpose,
} from "@/lib/validations/media";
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
  deleteObjects,
  deleteUploads,
  headUpload,
  listObjects,
  moveObjects,
  presignGet,
  presignUpload,
  type BucketKind,
} from "@/lib/media/storage";
import { getModerationContext } from "@/lib/moderation/permissions";
import { enqueueProcessMedia } from "@/lib/media/queue";
import { SHA256_PATTERN } from "@/lib/media/blocklist";
import { requestMediaRelocation } from "@/lib/media/access";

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
  const overQuota = await checkUploadQuota(userId, size);
  if (overQuota) return fail("CONFLICT", overQuota);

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

// ─── Evidence (global moderators only) ───────────────────────────────────────

export type EvidenceRecord = {
  id: string;
  purpose: string;
  postId: string | null;
  commentId: string | null;
  uploader: { id: string; username: string | null; email: string | null; deleted: boolean };
  sha256: string | null;
  accessAtDeletion: MediaAccess;
  uploadedAt: Date;
  deletedAt: Date;
  /** When it will be erased; `null` while on legal hold. */
  expiresAt: Date | null;
  legalHold: boolean;
  legalHoldReason: string | null;
  /** Signed URL of the display rendition, once it is in the vault. */
  url: string | null;
};

const EvidenceQuerySchema = z
  .object({
    userId: z.uuid().optional(),
    postId: z.uuid().optional(),
    sha256: z.string().regex(/^[0-9a-f]{64}$/).optional(),
  })
  .refine((q) => q.userId || q.postId || q.sha256, "Give a user, a post or a file hash.");

const DAY_MS = 24 * 60 * 60 * 1000;

async function isGlobalModerator(userId: string): Promise<boolean> {
  return (await prisma.globalModerator.count({ where: { userId } })) > 0;
}

/**
 * Deleted media kept as evidence, looked up by uploader, post or file hash.
 * Global moderators only; everyone else gets "not found".
 */
export async function findMediaEvidence(userId: string, query: unknown): Promise<ServiceResult<EvidenceRecord[]>> {
  if (!(await isGlobalModerator(userId))) return fail("NOT_FOUND", "Not found.");
  const parsed = EvidenceQuerySchema.safeParse(query);
  if (!parsed.success) return invalid(parsed.error, "Search is not valid.");

  return guard("findMediaEvidence", "Evidence could not be loaded.", async () => {
    const rows = await prisma.mediaEvidence.findMany({ where: parsed.data, orderBy: { deletedAt: "desc" }, take: 100 });
    const ids = [...new Set(rows.map((r) => r.userId))];
    const [live, deleted] = await Promise.all([
      prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, username: true, email: true } }),
      prisma.deletedAccount.findMany({ where: { id: { in: ids } }, select: { id: true, username: true, email: true } }),
    ]);
    const retentionMs = evidenceRetentionDays() * DAY_MS;
    const records = await Promise.all(
      rows.map(async (r): Promise<EvidenceRecord> => {
        const user = live.find((u) => u.id === r.userId);
        const gone = deleted.find((u) => u.id === r.userId);
        const variant = displayVariant(r.purpose as MediaPurpose, r.variants);
        return {
          id: r.id,
          purpose: r.purpose,
          postId: r.postId,
          commentId: r.commentId,
          uploader: {
            id: r.userId,
            username: user?.username ?? gone?.username ?? null,
            email: user?.email ?? gone?.email ?? null,
            deleted: !user,
          },
          sha256: r.sha256,
          accessAtDeletion: r.access,
          uploadedAt: r.uploadedAt,
          deletedAt: r.deletedAt,
          expiresAt: r.legalHold ? null : new Date(r.deletedAt.getTime() + retentionMs),
          legalHold: r.legalHold,
          legalHoldReason: r.legalHoldReason,
          url: variant && r.archivedAt ? await presignGet("VAULT", variant.key) : null,
        };
      })
    );
    return ok("Evidence loaded.", records);
  });
}

const LegalHoldSchema = z.object({
  evidenceId: z.uuid(),
  hold: z.boolean(),
  reason: z.string().trim().max(500).optional(),
});

/**
 * Puts evidence (and the deleted account it came from, if any) on legal
 * hold so it is never erased, or releases it. Global moderators only.
 */
export async function setEvidenceLegalHold(userId: string, input: unknown): Promise<ServiceResult> {
  if (!(await isGlobalModerator(userId))) return fail("NOT_FOUND", "Not found.");
  const parsed = LegalHoldSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Legal hold is not valid.");
  const { evidenceId, hold, reason } = parsed.data;
  if (hold && !reason) return fail("INVALID", "Give a reason for the legal hold.");

  const evidence = await prisma.mediaEvidence.findUnique({ where: { id: evidenceId }, select: { userId: true } });
  if (!evidence) return fail("NOT_FOUND", "Evidence not found.");

  return guard("setEvidenceLegalHold", "Legal hold could not be changed.", async () => {
    await prisma.mediaEvidence.update({
      where: { id: evidenceId },
      data: { legalHold: hold, legalHoldReason: hold ? reason : null },
    });
    return ok(hold ? "Evidence is on legal hold." : "Legal hold released.");
  });
}

// ─── Blocked files (#102) ────────────────────────────────────────────────────

const BlockHashSchema = z
  .object({
    sha256: z.string().trim().toLowerCase().regex(SHA256_PATTERN, "That isn't a SHA-256 file hash.").optional(),
    evidenceId: z.uuid().optional(),
    reason: z.string().trim().min(3, "Give a reason for blocking the file.").max(500),
  })
  .refine((b) => b.sha256 || b.evidenceId, "Give a file hash or an evidence record.");

/**
 * Blocks a file from ever being uploaded again, by its hash or by an
 * evidence record's hash, and hides every copy already posted (access
 * ADMINS; the worker moves them into the vault). Global moderators only.
 */
export async function blockMediaHash(userId: string, input: unknown): Promise<ServiceResult<{ sha256: string; hidden: number }>> {
  if (!(await isGlobalModerator(userId))) return fail("NOT_FOUND", "Not found.");
  const parsed = BlockHashSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Block is not valid.");
  const { evidenceId, reason } = parsed.data;

  let sha256 = parsed.data.sha256;
  if (!sha256 && evidenceId) {
    const evidence = await prisma.mediaEvidence.findUnique({ where: { id: evidenceId }, select: { sha256: true } });
    if (!evidence) return fail("NOT_FOUND", "Evidence not found.");
    if (!evidence.sha256) return fail("INVALID", "That evidence has no file hash.");
    sha256 = evidence.sha256;
  }
  const hash = sha256!;

  return guard("blockMediaHash", "The file could not be blocked.", async () => {
    const hidden = await prisma.$transaction(async (tx) => {
      await tx.blockedMediaHash.upsert({
        where: { sha256: hash },
        create: { sha256: hash, reason, blockedById: userId },
        update: { reason },
      });
      const { count } = await tx.media.updateMany({
        where: { sha256: hash, access: { not: MediaAccess.ADMINS } },
        data: { access: MediaAccess.ADMINS },
      });
      return count;
    });
    requestMediaRelocation(hidden);
    return ok(hidden ? `File blocked. ${hidden} posted ${hidden === 1 ? "copy was" : "copies were"} hidden.` : "File blocked.", {
      sha256: hash,
      hidden,
    });
  });
}

/** Lets a file be uploaded again. Copies hidden by the block stay hidden. Global moderators only. */
export async function unblockMediaHash(userId: string, sha256: unknown): Promise<ServiceResult> {
  if (!(await isGlobalModerator(userId))) return fail("NOT_FOUND", "Not found.");
  if (typeof sha256 !== "string" || !SHA256_PATTERN.test(sha256)) return fail("INVALID", "That isn't a SHA-256 file hash.");
  return guard("unblockMediaHash", "The file could not be unblocked.", async () => {
    const { count } = await prisma.blockedMediaHash.deleteMany({ where: { sha256 } });
    return count ? ok("File unblocked.") : fail("NOT_FOUND", "That file isn't blocked.");
  });
}

// ─── Storage lifecycle (run by the worker on a schedule) ─────────────────────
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

/**
 * Moves renditions so they sit where their access level says: PUBLIC in the
 * public media bucket, anything else in the private vault. Runs every
 * minute and right after a removal (requestMediaRelocation).
 */
export async function relocateMedia(): Promise<number> {
  const rows = await prisma.media.findMany({
    where: {
      status: MediaStatus.READY,
      OR: [
        { access: MediaAccess.PUBLIC, location: MediaBucket.VAULT },
        { access: { not: MediaAccess.PUBLIC }, location: MediaBucket.MEDIA },
      ],
    },
    select: { id: true, variants: true, access: true, location: true },
    take: MOVE_BATCH,
  });
  for (const m of rows) {
    const to = m.access === MediaAccess.PUBLIC ? MediaBucket.MEDIA : MediaBucket.VAULT;
    const missing = await moveObjects(variantKeys(m.variants), m.location as BucketKind, to);
    if (missing.length) console.warn(`relocateMedia: ${m.id} is missing ${missing.join(", ")}`);
    // Conditional: if access flipped back meanwhile, the next run moves it again.
    await prisma.media.updateMany({ where: { id: m.id, location: m.location }, data: { location: to } });
  }
  return rows.length;
}

/** Moves the renditions of newly deleted, used media into the vault. */
export async function archiveEvidence(): Promise<number> {
  const rows = await prisma.mediaEvidence.findMany({
    where: { archivedAt: null },
    orderBy: { deletedAt: "asc" },
    select: { id: true, variants: true, location: true },
    take: MOVE_BATCH,
  });
  for (const e of rows) {
    if (e.location !== MediaBucket.VAULT) {
      const missing = await moveObjects(variantKeys(e.variants), e.location as BucketKind, MediaBucket.VAULT);
      if (missing.length) console.warn(`archiveEvidence: ${e.id} is missing ${missing.join(", ")}`);
    }
    await prisma.mediaEvidence.update({
      where: { id: e.id },
      data: { location: MediaBucket.VAULT, archivedAt: new Date() },
    });
  }
  return rows.length;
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
    for (const kind of [MediaBucket.UPLOAD, MediaBucket.MEDIA, MediaBucket.VAULT] as const) {
      await deleteObjects(kind, batch.filter((d) => d.bucket === kind).map((d) => d.key));
    }
    await prisma.mediaDeletion.deleteMany({ where: { id: { in: batch.map((d) => d.id) } } });
    purged += batch.length;
    if (batch.length < PURGE_BATCH) break;
  }
  return purged;
}

/**
 * Finds objects whose owner no longer exists and deletes them: uploads and
 * public renditions with no Media row, vault objects with neither a Media
 * nor a MediaEvidence row. Only keys in the layout of src/lib/media/keys.ts
 * are considered, and only once older than MEDIA_RETENTION.orphanGraceMs.
 * Runs daily; it lists whole buckets, so see docs/media/README.md before
 * buckets get very large.
 */
export async function reconcileMediaStorage(now = new Date()): Promise<{ scanned: number; deleted: number }> {
  const cutoff = now.getTime() - MEDIA_RETENTION.orphanGraceMs;
  let scanned = 0;
  let deleted = 0;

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
      const [rows, evidence] = await Promise.all([
        prisma.media.findMany({ where: { id: { in: ids } }, select: { id: true } }),
        // Evidence not yet archived still has its files in the media bucket.
        bucket === MediaBucket.UPLOAD
          ? []
          : prisma.mediaEvidence.findMany({
              where: { id: { in: ids }, ...(bucket === MediaBucket.MEDIA && { archivedAt: null }) },
              select: { id: true },
            }),
      ]);
      const alive = new Set([...rows, ...evidence].map((m) => m.id));
      const orphans = candidates.filter((c) => !alive.has(c.mediaId)).map((c) => c.key);
      if (!orphans.length) continue;

      await deleteObjects(bucket, orphans);
      deleted += orphans.length;
    }
  }
  if (deleted) console.warn(`reconcileMediaStorage: deleted ${deleted} orphaned objects`);
  return { scanned, deleted };
}
