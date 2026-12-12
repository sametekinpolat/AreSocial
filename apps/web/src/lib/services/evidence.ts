import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { MediaAccess, Prisma, type EvidenceAction } from "@/generated/prisma/client";
import { fail, guard, invalid, ok, type ServiceResult } from "@/lib/services/result";
import { isGlobalModerator } from "@/lib/services/moderation";
import { PRIVATE_URL_TTL_SECONDS, evidenceRetentionDays } from "@/lib/media/config";
import { displayVariant } from "@/lib/media/keys";
import { presignGet, type BucketKind } from "@/lib/media/storage";
import { requestMediaRelocation } from "@/lib/media/access";
import { SHA256_PATTERN } from "@aresocial/shared/validations/media";
import { parseEvidenceQuery, type EvidenceLookup } from "@/lib/evidence/query";
import { postPath } from "@/lib/utils";
import type { MediaPurpose } from "@aresocial/shared/validations/media";
import {
  BlockHashSchema,
  EVIDENCE_LIMITS,
  EvidenceLogQuerySchema,
  EvidenceSearchSchema,
  LegalHoldSchema,
  type EvidenceActionName,
} from "@aresocial/shared/validations/evidence";

/**
 * Evidence (#102, #103): media that was put to use and later deleted, kept
 * in the vault for the retention period, and the blocked-file list. Global
 * moderators only; everyone else gets "not found".
 *
 * Every look at evidence and every change to it is written to the
 * append-only EvidenceAccessLog, in the same transaction as a change and
 * before anything is shown. If the log can't be written, nothing happens.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const NOT_FOUND = () => fail("NOT_FOUND", "Not found.");

type Db = Prisma.TransactionClient | typeof prisma;

type LogEntry = {
  action: EvidenceAction;
  evidenceId?: string | null;
  sha256?: string | null;
  targetUserId?: string | null;
  targetPostId?: string | null;
  details?: Prisma.InputJsonObject;
};

/** Adds a row to the evidence access log. Exported for other services that show evidence-grade media. */
export async function recordEvidenceAccess(db: Db, actorId: string, entry: LogEntry): Promise<void> {
  const actor = await db.user.findUnique({ where: { id: actorId }, select: { username: true } });
  await db.evidenceAccessLog.create({ data: { actorId, actorUsername: actor?.username ?? null, ...entry } });
}

// ─── Search ──────────────────────────────────────────────────────────────────

export type EvidenceRecord = {
  id: string;
  purpose: string;
  postId: string | null;
  commentId: string | null;
  /** The post it was attached to, if the post still exists. */
  post: { title: string; path: string } | null;
  uploader: { id: string; username: string | null; email: string | null; deleted: boolean };
  sha256: string | null;
  /** The file is on the blocked list. */
  blocked: boolean;
  accessAtDeletion: MediaAccess;
  uploadedAt: Date;
  deletedAt: Date;
  /** When it will be erased; `null` while on legal hold. */
  expiresAt: Date | null;
  legalHold: boolean;
  legalHoldReason: string | null;
  /** Whether there is a file to open (see openEvidenceFile). */
  hasFile: boolean;
};

/** Ids of live and deleted accounts with this username or email (case ignored). */
async function accountIds(field: "username" | "email", value: string): Promise<string[]> {
  const where = { [field]: { equals: value, mode: "insensitive" as const } };
  const [live, deleted] = await Promise.all([
    prisma.user.findMany({ where, select: { id: true } }),
    prisma.deletedAccount.findMany({ where, select: { id: true } }),
  ]);
  return [...new Set([...live, ...deleted].map((a) => a.id))];
}

/** The evidence filter for a lookup, and what the log should name as its target. */
async function resolveLookup(lookup: EvidenceLookup): Promise<{
  where: Prisma.MediaEvidenceWhereInput;
  target: Pick<LogEntry, "sha256" | "targetUserId" | "targetPostId">;
}> {
  switch (lookup.kind) {
    case "hash":
      return { where: { sha256: lookup.sha256 }, target: { sha256: lookup.sha256 } };
    case "post":
      return { where: { postId: lookup.postId }, target: { targetPostId: lookup.postId } };
    case "id":
      return { where: { OR: [{ userId: lookup.id }, { postId: lookup.id }, { id: lookup.id }] }, target: {} };
    case "email":
    case "username": {
      const ids = await accountIds(lookup.kind, lookup.kind === "email" ? lookup.email : lookup.username);
      return { where: { userId: { in: ids } }, target: { targetUserId: ids.length === 1 ? ids[0] : null } };
    }
  }
}

/**
 * Evidence looked up by username, email, post link, file hash or id (`q`),
 * or by exact `userId`, `postId` or `sha256`. Newest deletions first. The
 * search itself is logged; files are opened one at a time with
 * openEvidenceFile, so no file is fetched here.
 */
export async function findMediaEvidence(userId: string, input: unknown): Promise<ServiceResult<EvidenceRecord[]>> {
  if (!(await isGlobalModerator(userId))) return NOT_FOUND();
  const parsed = EvidenceSearchSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Search is not valid.");
  const { q, ...exact } = parsed.data;

  let lookup: Awaited<ReturnType<typeof resolveLookup>>;
  if (q) {
    const read = parseEvidenceQuery(q);
    if (!read) return fail("INVALID", "Type a username, an email, a post link or a file hash.");
    lookup = await resolveLookup(read);
  } else {
    lookup = {
      where: exact,
      target: { sha256: exact.sha256, targetUserId: exact.userId, targetPostId: exact.postId },
    };
  }

  return guard("findMediaEvidence", "Evidence could not be loaded.", async () => {
    const rows = await prisma.mediaEvidence.findMany({
      where: lookup.where,
      orderBy: { deletedAt: "desc" },
      take: EVIDENCE_LIMITS.results,
    });
    await recordEvidenceAccess(prisma, userId, {
      action: "SEARCH",
      ...lookup.target,
      details: { query: q ?? exact, found: rows.length },
    });

    const userIds = [...new Set(rows.map((r) => r.userId))];
    const postIds = [...new Set(rows.flatMap((r) => (r.postId ? [r.postId] : [])))];
    const hashes = [...new Set(rows.flatMap((r) => (r.sha256 ? [r.sha256] : [])))];
    const [live, deleted, posts, blocked] = await Promise.all([
      prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, username: true, email: true } }),
      prisma.deletedAccount.findMany({ where: { id: { in: userIds } }, select: { id: true, username: true, email: true } }),
      prisma.post.findMany({
        where: { id: { in: postIds } },
        select: { id: true, title: true, community: { select: { name: true } } },
      }),
      prisma.blockedMediaHash.findMany({ where: { sha256: { in: hashes } }, select: { sha256: true } }),
    ]);
    const blockedSet = new Set(blocked.map((b) => b.sha256));
    const retentionMs = evidenceRetentionDays() * DAY_MS;

    return ok(
      "Evidence loaded.",
      rows.map((r): EvidenceRecord => {
        const user = live.find((u) => u.id === r.userId);
        const gone = deleted.find((u) => u.id === r.userId);
        const post = posts.find((p) => p.id === r.postId);
        return {
          id: r.id,
          purpose: r.purpose,
          postId: r.postId,
          commentId: r.commentId,
          post: post ? { title: post.title, path: postPath(post.community.name, post.id, post.title) } : null,
          uploader: {
            id: r.userId,
            username: user?.username ?? gone?.username ?? null,
            email: user?.email ?? gone?.email ?? null,
            deleted: !user,
          },
          sha256: r.sha256,
          blocked: !!r.sha256 && blockedSet.has(r.sha256),
          accessAtDeletion: r.access,
          uploadedAt: r.uploadedAt,
          deletedAt: r.deletedAt,
          expiresAt: r.legalHold ? null : new Date(r.deletedAt.getTime() + retentionMs),
          legalHold: r.legalHold,
          legalHoldReason: r.legalHoldReason,
          hasFile: !!displayVariant(r.purpose as MediaPurpose, r.variants),
        };
      })
    );
  });
}

// ─── Opening a file ──────────────────────────────────────────────────────────

/**
 * A short-lived link to one deleted file, from the vault (or the media
 * bucket until the worker has moved it). Logged before the link is made.
 */
export async function openEvidenceFile(
  userId: string,
  evidenceId: unknown
): Promise<ServiceResult<{ url: string; expiresInSeconds: number }>> {
  if (!(await isGlobalModerator(userId))) return NOT_FOUND();
  if (!z.uuid().safeParse(evidenceId).success) return fail("NOT_FOUND", "Evidence not found.");
  const evidence = await prisma.mediaEvidence.findUnique({
    where: { id: evidenceId as string },
    select: { id: true, userId: true, postId: true, sha256: true, purpose: true, variants: true, location: true },
  });
  if (!evidence) return fail("NOT_FOUND", "Evidence not found.");
  const variant = displayVariant(evidence.purpose as MediaPurpose, evidence.variants);
  if (!variant) return fail("NOT_FOUND", "This evidence has no file to open.");

  return guard("openEvidenceFile", "The file could not be opened.", async () => {
    await recordEvidenceAccess(prisma, userId, {
      action: "VIEW_FILE",
      evidenceId: evidence.id,
      sha256: evidence.sha256,
      targetUserId: evidence.userId,
      targetPostId: evidence.postId,
    });
    const url = await presignGet(evidence.location as BucketKind, variant.key);
    return ok("File opened.", { url, expiresInSeconds: PRIVATE_URL_TTL_SECONDS });
  });
}

// ─── Legal hold ──────────────────────────────────────────────────────────────

/**
 * Puts evidence on legal hold so it is never erased, or releases it. The
 * deleted account it came from is kept as long as any of its evidence is.
 */
export async function setEvidenceLegalHold(userId: string, input: unknown): Promise<ServiceResult> {
  if (!(await isGlobalModerator(userId))) return NOT_FOUND();
  const parsed = LegalHoldSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Legal hold is not valid.");
  const data = parsed.data;

  const evidence = await prisma.mediaEvidence.findUnique({
    where: { id: data.evidenceId },
    select: { userId: true, postId: true, sha256: true, legalHoldReason: true },
  });
  if (!evidence) return fail("NOT_FOUND", "Evidence not found.");

  return guard("setEvidenceLegalHold", "Legal hold could not be changed.", async () => {
    await prisma.$transaction(async (tx) => {
      await tx.mediaEvidence.update({
        where: { id: data.evidenceId },
        data: { legalHold: data.hold, legalHoldReason: data.hold ? data.reason : null },
      });
      await recordEvidenceAccess(tx, userId, {
        action: data.hold ? "LEGAL_HOLD" : "LEGAL_HOLD_RELEASE",
        evidenceId: data.evidenceId,
        sha256: evidence.sha256,
        targetUserId: evidence.userId,
        targetPostId: evidence.postId,
        details: data.hold ? { reason: data.reason } : { previousReason: evidence.legalHoldReason },
      });
    });
    return ok(data.hold ? "Evidence is on legal hold." : "Legal hold released.");
  });
}

// ─── Blocked files ───────────────────────────────────────────────────────────

/**
 * Blocks a file from ever being uploaded again, by its hash or by an
 * evidence record's hash, and hides every copy already posted (access
 * ADMINS; the worker moves them into the vault).
 */
export async function blockMediaHash(userId: string, input: unknown): Promise<ServiceResult<{ sha256: string; hidden: number }>> {
  if (!(await isGlobalModerator(userId))) return NOT_FOUND();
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
      await recordEvidenceAccess(tx, userId, {
        action: "BLOCK_FILE",
        evidenceId: evidenceId ?? null,
        sha256: hash,
        details: { reason, hidden: count },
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

/** Lets a file be uploaded again. Copies hidden by the block stay hidden. */
export async function unblockMediaHash(userId: string, sha256: unknown): Promise<ServiceResult> {
  if (!(await isGlobalModerator(userId))) return NOT_FOUND();
  if (typeof sha256 !== "string" || !SHA256_PATTERN.test(sha256)) return fail("INVALID", "That isn't a SHA-256 file hash.");
  return guard("unblockMediaHash", "The file could not be unblocked.", async () => {
    const removed = await prisma.$transaction(async (tx) => {
      const block = await tx.blockedMediaHash.findUnique({ where: { sha256 }, select: { reason: true } });
      if (!block) return false;
      await tx.blockedMediaHash.delete({ where: { sha256 } });
      await recordEvidenceAccess(tx, userId, { action: "UNBLOCK_FILE", sha256, details: { previousReason: block.reason } });
      return true;
    });
    return removed ? ok("File unblocked.") : fail("NOT_FOUND", "That file isn't blocked.");
  });
}

export type BlockedFile = {
  sha256: string;
  reason: string;
  blockedBy: string | null;
  createdAt: Date;
};

/** The blocked-file list, newest first. Reading the list isn't logged; it holds no files. */
export async function listBlockedFiles(userId: string): Promise<ServiceResult<BlockedFile[]>> {
  if (!(await isGlobalModerator(userId))) return NOT_FOUND();
  return guard("listBlockedFiles", "Blocked files could not be loaded.", async () => {
    const rows = await prisma.blockedMediaHash.findMany({ orderBy: { createdAt: "desc" }, take: EVIDENCE_LIMITS.blockedFiles });
    const ids = [...new Set(rows.flatMap((r) => (r.blockedById ? [r.blockedById] : [])))];
    const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, username: true } });
    return ok(
      "Blocked files loaded.",
      rows.map((r) => ({
        sha256: r.sha256,
        reason: r.reason,
        blockedBy: users.find((u) => u.id === r.blockedById)?.username ?? null,
        createdAt: r.createdAt,
      }))
    );
  });
}

// ─── The access log ──────────────────────────────────────────────────────────

export type EvidenceLogEntry = {
  id: string;
  actorId: string;
  actorUsername: string | null;
  action: EvidenceActionName;
  evidenceId: string | null;
  sha256: string | null;
  targetUserId: string | null;
  targetPostId: string | null;
  details: Record<string, unknown> | null;
  createdAt: Date;
};

export type EvidenceLogPage = {
  entries: EvidenceLogEntry[];
  /** Pass as `cursor` for older entries; `null` when there are none. */
  nextCursor: string | null;
  /** Everyone who appears in the log, for the filter. */
  actors: { id: string; username: string | null }[];
};

/** The access log, newest first, optionally for one moderator or one action. Read-only. */
export async function getEvidenceLog(userId: string, input: unknown = {}): Promise<ServiceResult<EvidenceLogPage>> {
  if (!(await isGlobalModerator(userId))) return NOT_FOUND();
  const parsed = EvidenceLogQuerySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Filter is not valid.");
  const { actorId, action, cursor } = parsed.data;

  return guard("getEvidenceLog", "The access log could not be loaded.", async () => {
    const [rows, actors] = await Promise.all([
      prisma.evidenceAccessLog.findMany({
        where: { actorId, action },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: EVIDENCE_LIMITS.logPageSize + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      }),
      prisma.evidenceAccessLog.findMany({
        distinct: ["actorId"],
        orderBy: [{ actorId: "asc" }, { createdAt: "desc" }],
        select: { actorId: true, actorUsername: true },
      }),
    ]);
    const page = rows.slice(0, EVIDENCE_LIMITS.logPageSize);
    return ok("Access log loaded.", {
      entries: page.map((r) => ({
        ...r,
        action: r.action as EvidenceActionName,
        details: (r.details as Record<string, unknown> | null) ?? null,
      })),
      nextCursor: rows.length > page.length ? page[page.length - 1].id : null,
      actors: actors.map((a) => ({ id: a.actorId, username: a.actorUsername })),
    });
  });
}
