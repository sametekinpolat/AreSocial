import { prisma } from "@/lib/prisma";
import { MediaBucket, MediaStatus } from "@/generated/prisma/client";
import { emailWaitingSince } from "@/lib/email-queue";
import { withEmailQueue, withExportQueue, withMediaQueue, withPushQueue } from "@/lib/media/queue";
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
  /** Emails given up on within the last hour (#452): the mail server is away or refuses them. */
  failedEmails: 10,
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
  /** Push notifications (#391). Failed runs aren't a problem by themselves: the next one tries again. */
  pushes: { workers: number; waiting: number; active: number; failed: number; oldestWaitingMs: number | null };
  /** Emails sent in the background (#452). `delayed` ones wait for a retry, or for the daily limit to start again; one is the hourly clean-up. */
  emails: { workers: number; waiting: number; active: number; delayed: number; failed: number; oldestWaitingMs: number | null };
  backlog: { stuckProcessing: number; pendingDeletions: number; unarchivedEvidence: number; hiddenInPublicBucket: number; failedMoves: number };
  storage: { reachable: boolean };
  /** null when no scanner is configured (CLAMAV_HOST unset). */
  antivirus: { reachable: boolean } | null;
  checkedAt: string;
};

export async function getMediaHealth(now = new Date()): Promise<MediaHealth> {
  const ago = (ms: number) => new Date(now.getTime() - ms);

  const [[counts, workers, [oldest]], [exportCounts, exportWorkers], [pushCounts, pushWorkers, [oldestPush]], [emailCounts, emailWorkers, waitingEmails, failedEmails], stuckProcessing, pendingDeletions, unarchivedEvidence, misplaced, failedMedia, failedEvidence, scanner, storage] = await Promise.all([
    withMediaQueue((queue) =>
      Promise.all([queue.getJobCounts("waiting", "active", "delayed", "failed"), queue.getWorkers(), queue.getWaiting(0, 0)])
    ),
    withExportQueue((queue) => Promise.all([queue.getJobCounts("waiting", "active", "failed"), queue.getWorkers()])),
    withPushQueue((queue) =>
      Promise.all([queue.getJobCounts("waiting", "active", "failed"), queue.getWorkers(), queue.getWaiting(0, 0)])
    ),
    withEmailQueue((queue) =>
      Promise.all([
        // Emails have a priority, and BullMQ counts those apart from "waiting".
        queue.getJobCounts("prioritized", "active", "delayed", "failed"),
        queue.getWorkers(),
        queue.getPrioritized(0, 999),
        // The newest ones: enough to see whether the limit was passed within the hour.
        queue.getFailed(0, HEALTH_LIMITS.failedEmails - 1),
      ])
    ),
    prisma.media.count({ where: { status: MediaStatus.PROCESSING, uploadedAt: { lt: ago(HEALTH_LIMITS.processingMs) } } }),
    prisma.mediaDeletion.count({ where: { createdAt: { lt: ago(HEALTH_LIMITS.outboxMs) } } }),
    prisma.mediaEvidence.count({ where: { archivedAt: null, deletedAt: { lt: ago(HEALTH_LIMITS.outboxMs) } } }),
    // Hidden media still in the public bucket: the relocate sweep is behind.
    prisma.media.count({ where: { access: { not: "PUBLIC" }, location: MediaBucket.MEDIA, status: MediaStatus.READY } }),
    // Items whose last move failed (#476): a bad file, where the ones above can be a slow worker.
    prisma.media.count({
      where: {
        status: MediaStatus.READY,
        moveFailedAt: { not: null },
        OR: [
          { access: "PUBLIC", location: MediaBucket.VAULT },
          { access: { not: "PUBLIC" }, location: MediaBucket.MEDIA },
        ],
      },
    }),
    prisma.mediaEvidence.count({ where: { archivedAt: null, moveFailedAt: { not: null } } }),
    isScannerEnabled() ? pingScanner() : Promise.resolve(null),
    pingStorage(),
  ]);
  const failedMoves = failedMedia + failedEvidence;
  const oldestWaitingMs = oldest ? now.getTime() - oldest.timestamp : null;
  // Push jobs are added ahead of time: they wait from the end of their delay.
  const oldestPushMs = oldestPush ? now.getTime() - oldestPush.timestamp - (oldestPush.opts.delay ?? 0) : null;
  const oldestEmailMs = waitingEmails.length ? now.getTime() - Math.min(...waitingEmails.map(emailWaitingSince)) : null;
  const recentlyFailedEmails = failedEmails.filter((job) => (job.finishedOn ?? 0) > ago(60 * MINUTE).getTime()).length;

  const problems: string[] = [];
  if (workers.length === 0) problems.push("No media worker is connected.");
  if (exportWorkers.length === 0) problems.push("No export worker is connected.");
  if (pushWorkers.length === 0) problems.push("No push worker is connected.");
  if (emailWorkers.length === 0) problems.push("No email worker is connected.");
  if (oldestWaitingMs !== null && oldestWaitingMs > HEALTH_LIMITS.oldestWaitingMs) {
    problems.push(`A job has waited ${Math.round(oldestWaitingMs / MINUTE)} minutes.`);
  }
  if (oldestPushMs !== null && oldestPushMs > HEALTH_LIMITS.oldestWaitingMs) {
    problems.push(`A push run has waited ${Math.round(oldestPushMs / MINUTE)} minutes.`);
  }
  if (oldestEmailMs !== null && oldestEmailMs > HEALTH_LIMITS.oldestWaitingMs) {
    problems.push(`An email has waited ${Math.round(oldestEmailMs / MINUTE)} minutes.`);
  }
  if (recentlyFailedEmails >= HEALTH_LIMITS.failedEmails) {
    problems.push(`${recentlyFailedEmails} or more emails couldn't be sent within the last hour.`);
  }
  const failed = (counts.failed ?? 0) + (exportCounts.failed ?? 0);
  if (failed > HEALTH_LIMITS.failedJobs) problems.push(`${failed} jobs failed recently.`);
  if (stuckProcessing) problems.push(`${stuckProcessing} uploads are stuck processing.`);
  if (pendingDeletions) problems.push(`${pendingDeletions} objects are overdue for deletion.`);
  if (unarchivedEvidence) problems.push(`${unarchivedEvidence} evidence items haven't moved into the vault.`);
  if (misplaced) problems.push(`${misplaced} hidden media items are still in the public bucket.`);
  if (failedMoves) problems.push(`${failedMoves} media items couldn't be moved at the last try (their ids are in the worker's log).`);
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
    pushes: {
      workers: pushWorkers.length,
      waiting: pushCounts.waiting ?? 0,
      active: pushCounts.active ?? 0,
      failed: pushCounts.failed ?? 0,
      oldestWaitingMs: oldestPushMs,
    },
    emails: {
      workers: emailWorkers.length,
      waiting: emailCounts.prioritized ?? 0,
      active: emailCounts.active ?? 0,
      delayed: emailCounts.delayed ?? 0,
      failed: emailCounts.failed ?? 0,
      oldestWaitingMs: oldestEmailMs,
    },
    backlog: { stuckProcessing, pendingDeletions, unarchivedEvidence, hiddenInPublicBucket: misplaced, failedMoves },
    storage: { reachable: storage },
    antivirus: scanner === null ? null : { reachable: scanner },
    checkedAt: now.toISOString(),
  };
}
