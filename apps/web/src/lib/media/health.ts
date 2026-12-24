import { prisma } from "@/lib/prisma";
import { MediaBucket, MediaStatus } from "@/generated/prisma/client";
import { withExportQueue, withMediaQueue } from "@/lib/media/queue";
import { isScannerEnabled, pingScanner } from "@/lib/media/clamav";
import { pingStorage } from "@/lib/media/storage";

/**
 * Is the media pipeline keeping up? (#102)
 *
 * Read by GET /api/health/media (for an uptime monitor, which does the
 * alerting) and `pnpm media:health`. Every check that fails adds a
 * line to `problems`; no problems means healthy.
 */

const MINUTE = 60 * 1000;

/** When a backlog counts as a problem. */
export const HEALTH_LIMITS = {
  /** A job waiting this long means the workers are down or overloaded. */
  oldestWaitingMs: 5 * MINUTE,
  /** Failed jobs kept in Redis (about the last 24 hours). */
  failedJobs: 50,
  /** Uploads processing for this long are stuck. */
  processingMs: 15 * MINUTE,
  /** Objects waiting for deletion, or evidence waiting to move into the vault, this long. */
  outboxMs: 30 * MINUTE,
};

export type MediaHealth = {
  healthy: boolean;
  problems: string[];
  queue: { workers: number; waiting: number; active: number; delayed: number; failed: number; oldestWaitingMs: number | null };
  /** "Download your data" (#390). Waiting is normal here: one export runs at a time. */
  exports: { workers: number; waiting: number; active: number; failed: number };
  backlog: { stuckProcessing: number; pendingDeletions: number; unarchivedEvidence: number; hiddenInPublicBucket: number };
  storage: { reachable: boolean };
  /** null when no scanner is configured (CLAMAV_HOST unset). */
  antivirus: { reachable: boolean } | null;
  checkedAt: string;
};

export async function getMediaHealth(now = new Date()): Promise<MediaHealth> {
  const ago = (ms: number) => new Date(now.getTime() - ms);

  const [[counts, workers, [oldest]], [exportCounts, exportWorkers], stuckProcessing, pendingDeletions, unarchivedEvidence, misplaced, scanner, storage] = await Promise.all([
    withMediaQueue((queue) =>
      Promise.all([queue.getJobCounts("waiting", "active", "delayed", "failed"), queue.getWorkers(), queue.getWaiting(0, 0)])
    ),
    withExportQueue((queue) => Promise.all([queue.getJobCounts("waiting", "active", "failed"), queue.getWorkers()])),
    prisma.media.count({ where: { status: MediaStatus.PROCESSING, uploadedAt: { lt: ago(HEALTH_LIMITS.processingMs) } } }),
    prisma.mediaDeletion.count({ where: { createdAt: { lt: ago(HEALTH_LIMITS.outboxMs) } } }),
    prisma.mediaEvidence.count({ where: { archivedAt: null, deletedAt: { lt: ago(HEALTH_LIMITS.outboxMs) } } }),
    // Hidden media still in the public bucket: the relocate sweep is behind.
    prisma.media.count({ where: { access: { not: "PUBLIC" }, location: MediaBucket.MEDIA, status: MediaStatus.READY } }),
    isScannerEnabled() ? pingScanner() : Promise.resolve(null),
    pingStorage(),
  ]);
  const oldestWaitingMs = oldest ? now.getTime() - oldest.timestamp : null;

  const problems: string[] = [];
  if (workers.length === 0) problems.push("No media worker is connected.");
  if (exportWorkers.length === 0) problems.push("No export worker is connected.");
  if (oldestWaitingMs !== null && oldestWaitingMs > HEALTH_LIMITS.oldestWaitingMs) {
    problems.push(`A job has waited ${Math.round(oldestWaitingMs / MINUTE)} minutes.`);
  }
  const failed = (counts.failed ?? 0) + (exportCounts.failed ?? 0);
  if (failed > HEALTH_LIMITS.failedJobs) problems.push(`${failed} jobs failed recently.`);
  if (stuckProcessing) problems.push(`${stuckProcessing} uploads are stuck processing.`);
  if (pendingDeletions) problems.push(`${pendingDeletions} objects are overdue for deletion.`);
  if (unarchivedEvidence) problems.push(`${unarchivedEvidence} evidence items haven't moved into the vault.`);
  if (misplaced) problems.push(`${misplaced} hidden media items are still in the public bucket.`);
  // Uploads wait (and retry) while the scanner is down, so this is an outage.
  if (scanner === false) problems.push("The antivirus scanner (ClamAV) isn't answering.");
  if (!storage) problems.push("Media storage isn't answering.");

  return {
    healthy: problems.length === 0,
    problems,
    queue: {
      workers: workers.length,
      waiting: counts.waiting ?? 0,
      active: counts.active ?? 0,
      delayed: counts.delayed ?? 0,
      failed: counts.failed ?? 0,
      oldestWaitingMs,
    },
    exports: {
      workers: exportWorkers.length,
      waiting: exportCounts.waiting ?? 0,
      active: exportCounts.active ?? 0,
      failed: exportCounts.failed ?? 0,
    },
    backlog: { stuckProcessing, pendingDeletions, unarchivedEvidence, hiddenInPublicBucket: misplaced },
    storage: { reachable: storage },
    antivirus: scanner === null ? null : { reachable: scanner },
    checkedAt: now.toISOString(),
  };
}
