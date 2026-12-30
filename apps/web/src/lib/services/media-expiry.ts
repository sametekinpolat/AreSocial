import { MediaAccess, MediaBucket, MediaPurpose, MediaStatus, Prisma } from "@/generated/prisma/client";
import { evidenceRetentionDays } from "@/lib/media/config";
import { variantKeys } from "@/lib/media/keys";
import { prisma } from "@/lib/prisma";
import { activeHolds } from "@/lib/services/legal-records";
import { OPEN_REPORT } from "@/lib/services/reports";

/**
 * Erasing photos for good once the retention period is over (#103, #455):
 * the worker's daily "expire" job, and a preview of it (`pnpm media:expiry`).
 * Both use the same conditions, so the preview shows what the job would do.
 *
 * The period counts from the day a photo was hidden or deleted:
 *   - hidden photos (Media, not PUBLIC)       → restrictedAt
 *   - edited out, replaced (MediaEvidence)    → deletedAt
 *
 * Only photos are erased. Their post, comments and mod log stay.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const BATCH = 500;
const MAX_BATCHES = 20;
/** The most photos one run erases; the next run goes on. */
export const EXPIRY_PER_RUN = BATCH * MAX_BATCHES;

const PROFILE_PURPOSES: MediaPurpose[] = [MediaPurpose.AVATAR, MediaPurpose.BANNER];
const HIDDEN = { access: { not: MediaAccess.PUBLIC }, attachedAt: { not: null }, status: MediaStatus.READY } satisfies Prisma.MediaWhereInput;

const cutoffFor = (days: number, now: Date) => new Date(now.getTime() - days * DAY_MS);

/**
 * Photos nothing asks to keep: no legal hold on their owner, post or comment,
 * and no open report about the post or comment, or about the profile for
 * avatars and banners. The fields are the same on Media and MediaEvidence.
 */
async function notKept() {
  const [holds, reports] = await Promise.all([
    activeHolds(),
    prisma.report.findMany({
      where: OPEN_REPORT,
      select: { postId: true, commentId: true, messageId: true, reportedUserId: true },
    }),
  ]);
  const content = [...new Set([...holds.content, ...reports.flatMap((r) => r.commentId ?? r.postId ?? [])])];
  const profiles = [
    ...new Set(reports.flatMap((r) => (r.postId || r.commentId || r.messageId ? [] : (r.reportedUserId ?? [])))),
  ];
  return {
    AND: [
      { userId: { notIn: holds.users } },
      // NOT IN is never true for null, so null has to be allowed by itself.
      { OR: [{ postId: null }, { postId: { notIn: content } }] },
      { OR: [{ commentId: null }, { commentId: { notIn: content } }] },
      { OR: [{ purpose: { notIn: PROFILE_PURPOSES } }, { userId: { notIn: profiles } }] },
    ],
  } satisfies Prisma.MediaWhereInput & Prisma.MediaEvidenceWhereInput;
}

/** What may be erased now. Files still on their way to the vault wait for a later run. */
async function dueWhere(cutoff: Date) {
  const free = await notKept();
  return {
    hidden: { ...HIDDEN, restrictedAt: { lt: cutoff }, location: MediaBucket.VAULT, ...free } satisfies Prisma.MediaWhereInput,
    evidence: {
      deletedAt: { lt: cutoff },
      legalHold: false,
      archivedAt: { not: null },
      ...free,
    } satisfies Prisma.MediaEvidenceWhereInput,
  };
}

/**
 * Which DeletedAccount rows (`d`) may go: past the period, and nothing we keep
 * still needs the name and email (#415). Photos in `leaving` don't count.
 *
 * Anything new that is kept for legal reasons and only has the user's id must
 * be added here. Posts, comments and messages people can still see don't
 * count: they stay for ever, and so would the name.
 */
function dueAccountSql(cutoff: Date, leaving: { hidden: string[]; evidence: string[] } = { hidden: [], evidence: [] }) {
  return Prisma.sql`d."deletedAt" < ${cutoff}
    AND NOT EXISTS (SELECT 1 FROM "LegalHold" h WHERE h.kind = 'USER' AND h."targetId" = d.id AND h."releasedAt" IS NULL)
    AND NOT EXISTS (
      SELECT 1 FROM "LegalHold" h JOIN "Post" p ON p.id = h."targetId"
      WHERE h.kind = 'POST' AND h."releasedAt" IS NULL AND p."userId" = d.id)
    AND NOT EXISTS (
      SELECT 1 FROM "LegalHold" h JOIN "Comment" c ON c.id = h."targetId"
      WHERE h.kind = 'COMMENT' AND h."releasedAt" IS NULL AND c."userId" = d.id)
    AND NOT EXISTS (SELECT 1 FROM "ContentOrigin" o WHERE o."userId" = d.id)
    AND NOT EXISTS (SELECT 1 FROM "WebSession" s WHERE s."userId" = d.id)
    AND NOT EXISTS (SELECT 1 FROM "MobileSession" s WHERE s."userId" = d.id)
    AND NOT EXISTS (SELECT 1 FROM "MediaEvidence" e WHERE e."userId" = d.id AND e.id <> ALL(${leaving.evidence}::uuid[]))
    -- The same photos as HIDDEN.
    AND NOT EXISTS (
      SELECT 1 FROM "Media" m
      WHERE m."userId" = d.id AND m.access <> 'PUBLIC' AND m."attachedAt" IS NOT NULL AND m.status = 'READY'
        AND m.id <> ALL(${leaving.hidden}::uuid[]))
    -- Deleted or removed messages, until eraseExpiredMessages empties them.
    AND NOT EXISTS (
      SELECT 1 FROM "Message" x
      WHERE x."senderId" = d.id AND x.body IS NOT NULL AND (x."deletedAt" IS NOT NULL OR x."removedAt" IS NOT NULL))`;
}

/** Repeats `step`, which returns how many rows it handled, until it runs out or reaches the limit. */
async function inBatches(step: () => Promise<number>): Promise<number> {
  let total = 0;
  for (let i = 0; i < MAX_BATCHES; i++) {
    const count = await step();
    total += count;
    if (count < BATCH) break;
  }
  return total;
}

/**
 * Erases photos past the retention period, and the records of deleted
 * accounts that nothing needs any more. Hidden photos become evidence first, with the
 * date they were hidden (the Media delete trigger), so all files leave the
 * same way: through the MediaDeletion outbox, in the transaction that deletes
 * their row. Holds and reports are read again for every batch.
 */
export async function expireEvidence(now = new Date()): Promise<{ evidence: number; accounts: number }> {
  const cutoff = cutoffFor(evidenceRetentionDays(), now);

  await inBatches(async () => {
    const { hidden } = await dueWhere(cutoff);
    const rows = await prisma.media.findMany({ where: hidden, select: { id: true }, orderBy: { restrictedAt: "asc" }, take: BATCH });
    await prisma.media.deleteMany({ where: { ...hidden, id: { in: rows.map((m) => m.id) } } });
    return rows.length;
  });

  const evidence = await inBatches(async () => {
    const { evidence: due } = await dueWhere(cutoff);
    const rows = await prisma.mediaEvidence.findMany({
      where: due,
      select: { id: true, variants: true },
      orderBy: { deletedAt: "asc" },
      take: BATCH,
    });
    if (!rows.length) return 0;
    await prisma.$transaction([
      prisma.mediaDeletion.createMany({
        data: rows.flatMap((e) => variantKeys(e.variants).map((key) => ({ bucket: MediaBucket.VAULT, key }))),
        skipDuplicates: true,
      }),
      prisma.mediaEvidence.deleteMany({ where: { id: { in: rows.map((e) => e.id) } } }),
    ]);
    return rows.length;
  });

  const accounts = await prisma.$executeRaw`DELETE FROM "DeletedAccount" d WHERE ${dueAccountSql(cutoff)}`;
  return { evidence, accounts };
}

export type ExpiryPreview = {
  days: number;
  /** Photos hidden or deleted before this moment are past the period. */
  cutoff: Date;
  /** Photos that would be erased, and the space they take. */
  hidden: number;
  evidence: number;
  bytes: number;
  /** Records of deleted accounts that would go too. */
  accounts: number;
  /** Past the period, but on legal hold, reported, or not in the vault yet. */
  keptBack: number;
};

/** What expireEvidence would erase now, with this many days as the period. Only reads. */
export async function previewExpiry(days = evidenceRetentionDays(), now = new Date()): Promise<ExpiryPreview> {
  const cutoff = cutoffFor(days, now);
  const due = await dueWhere(cutoff);
  const [hidden, evidence, oldHidden, oldEvidence] = await Promise.all([
    prisma.media.findMany({ where: due.hidden, select: { id: true, variants: true } }),
    prisma.mediaEvidence.findMany({ where: due.evidence, select: { id: true, variants: true } }),
    prisma.media.count({ where: { ...HIDDEN, restrictedAt: { lt: cutoff } } }),
    prisma.mediaEvidence.count({ where: { deletedAt: { lt: cutoff } } }),
  ]);
  const leaving = { hidden: hidden.map((m) => m.id), evidence: evidence.map((e) => e.id) };
  const [{ accounts }] = await prisma.$queryRaw<{ accounts: number }[]>`
    SELECT count(*)::int AS accounts FROM "DeletedAccount" d WHERE ${dueAccountSql(cutoff, leaving)}`;
  return {
    days,
    cutoff,
    hidden: hidden.length,
    evidence: evidence.length,
    bytes: [...hidden, ...evidence].reduce((sum, m) => sum + variantBytes(m.variants), 0),
    accounts,
    keptBack: oldHidden + oldEvidence - hidden.length - evidence.length,
  };
}

function variantBytes(variants: Prisma.JsonValue): number {
  return Object.values((variants ?? {}) as Record<string, { bytes?: number } | null>).reduce((sum, v) => sum + (v?.bytes ?? 0), 0);
}
