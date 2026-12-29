import { MediaAccess, MediaBucket, MediaPurpose, MediaStatus, type Prisma } from "@/generated/prisma/client";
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

type Due = Awaited<ReturnType<typeof dueWhere>>;

/**
 * Records of deleted accounts past the period that no photo needs any more:
 * no evidence and no hidden photo of theirs is left, apart from `leaving`.
 */
async function dueAccounts(cutoff: Date, leaving?: Due): Promise<string[]> {
  const old = await prisma.deletedAccount.findMany({
    where: { deletedAt: { lt: cutoff }, legalHold: false },
    select: { id: true },
  });
  const userId = { in: old.map((a) => a.id) };
  const [evidence, hidden] = await Promise.all([
    prisma.mediaEvidence.findMany({
      where: { userId, ...(leaving && { NOT: leaving.evidence }) },
      distinct: ["userId"],
      select: { userId: true },
    }),
    prisma.media.findMany({
      where: { ...HIDDEN, userId, ...(leaving && { NOT: leaving.hidden }) },
      distinct: ["userId"],
      select: { userId: true },
    }),
  ]);
  const needed = new Set([...evidence, ...hidden].map((m) => m.userId));
  return old.map((a) => a.id).filter((id) => !needed.has(id));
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
 * Erases photos past the retention period, and the records of the deleted
 * accounts they pointed at. Hidden photos become evidence first, with the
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

  const { count: accounts } = await prisma.deletedAccount.deleteMany({ where: { id: { in: await dueAccounts(cutoff) } } });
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
  /** Records of deleted accounts that would go with them. */
  accounts: number;
  /** Past the period, but on legal hold, reported, or not in the vault yet. */
  keptBack: number;
};

/** What expireEvidence would erase now, with this many days as the period. Only reads. */
export async function previewExpiry(days = evidenceRetentionDays(), now = new Date()): Promise<ExpiryPreview> {
  const cutoff = cutoffFor(days, now);
  const due = await dueWhere(cutoff);
  const [hidden, evidence, oldHidden, oldEvidence, accounts] = await Promise.all([
    prisma.media.findMany({ where: due.hidden, select: { variants: true } }),
    prisma.mediaEvidence.findMany({ where: due.evidence, select: { variants: true } }),
    prisma.media.count({ where: { ...HIDDEN, restrictedAt: { lt: cutoff } } }),
    prisma.mediaEvidence.count({ where: { deletedAt: { lt: cutoff } } }),
    dueAccounts(cutoff, due),
  ]);
  return {
    days,
    cutoff,
    hidden: hidden.length,
    evidence: evidence.length,
    bytes: [...hidden, ...evidence].reduce((sum, m) => sum + variantBytes(m.variants), 0),
    accounts: accounts.length,
    keptBack: oldHidden + oldEvidence - hidden.length - evidence.length,
  };
}

function variantBytes(variants: Prisma.JsonValue): number {
  return Object.values((variants ?? {}) as Record<string, { bytes?: number } | null>).reduce((sum, v) => sum + (v?.bytes ?? 0), 0);
}
