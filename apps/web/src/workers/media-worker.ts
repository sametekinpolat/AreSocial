/**
 * Media worker: `pnpm worker:media`. Consumes the "media", "exports",
 * "pushes" and "emails" queues (see src/lib/media/queue.ts and docs/media/README.md).
 *
 * Run as many copies as you need, on any machine that reaches Postgres,
 * Redis and the S3 store. Each copy processes MEDIA_WORKER_CONCURRENCY jobs
 * at once, plus one data export, one push run and three emails. In production run it in its own container: no inbound network,
 * a non-root user, and CPU/memory limits, since it is the one process that
 * parses untrusted files and fetches user-given links (link previews).
 */
import { access, constants } from "node:fs/promises";
import sharp from "sharp";
import { checkDeployEnv } from "@/lib/deploy-env";
import { UnrecoverableError, Worker, type Job } from "bullmq";
import {
  EMAIL_QUEUE,
  emailQueue,
  enqueueDataExport,
  EXPORT_QUEUE,
  exportQueue,
  MEDIA_QUEUE,
  mediaQueue,
  PUSH_QUEUE,
  pushQueue,
  redisConnection,
  removeOldPushSchedule,
  schedulePushes,
  type DataExportJob,
  type EventNotifyJob,
  type LinkPreviewJob,
  type ProcessMediaJob,
  type PushReceiptsJob,
} from "@/lib/media/queue";
import { failIfUnfinished, noteJobSuccess, startSchedules } from "@/lib/job-health";
import { processEmailJob } from "@/lib/email-jobs";
import { pruneFailedEmails } from "@/lib/email-queue";
import { dataExportDir } from "@/lib/data-export/config";
import { handleFailedJob } from "@/lib/media/failed-jobs";
import { fetchLinkPreview } from "@/lib/media/link-preview-fetcher";
import { pruneUnusedLinkPreviews } from "@/lib/media/link-preview-store";
import { processMedia } from "@/lib/media/processor";
import {
  archiveAndPurge,
  cleanupMedia,
  reconcileMediaStorage,
  relocateMedia,
} from "@/lib/services/media";
import { expireEvidence } from "@/lib/services/media-expiry";
import { buildDataExport, expireDataExports } from "@/lib/services/data-export";
import { notifyEventMembers } from "@/lib/services/events";
import { expireOldInvites } from "@/lib/services/invite-expiry";
import { pruneOldNotifications } from "@/lib/services/notifications";
import { checkPushReceipts, pushProvider, sendPendingPushes } from "@/lib/services/push";
import { finalizeDueAccountDeletions } from "@/lib/services/account-deletion-final";
import { hideDeletedCommunityPhotos } from "@/lib/services/deleted-communities";
import { getMediaConfig } from "@/lib/media/config";
import { isScannerEnabled } from "@/lib/media/clamav";
import { prisma } from "@/lib/prisma";
import { reportError } from "@/lib/report-error";
import { updateGeoipDatabases } from "@/lib/geoip-update";
import { expireActivityRecords } from "@/lib/services/legal-records";
import { eraseExpiredMessages } from "@/lib/services/messages";
import { runTwoFactorMaintenance } from "@/lib/services/two-factor";

// A deployed worker stops here when a setting it needs is missing (#249).
// First, so the error lists all of them and not only the storage ones.
checkDeployEnv("worker");

// Fail fast on a missing setting instead of failing every job.
getMediaConfig();
await access(dataExportDir(), constants.W_OK);

// libvips: no cross-job cache (memory stays flat), and let concurrency come
// from the job count rather than every job grabbing every core.
sharp.cache(false);
sharp.concurrency(Math.max(1, Number(process.env.MEDIA_SHARP_THREADS || 2)));

const concurrency = Math.max(1, Number(process.env.MEDIA_WORKER_CONCURRENCY || 2));

// Push notifications (#273, #391): what's new since each phone's last push.
// Off unless PUSH_NOTIFICATIONS=expo.
await schedulePushes(pushProvider() === "expo");

const worker = new Worker(
  MEDIA_QUEUE,
  async (job: Job) => {
    switch (job.name) {
      case "process": {
        const { mediaId } = job.data as ProcessMediaJob;
        return processMedia(mediaId);
      }
      case "link-preview":
        return fetchLinkPreview((job.data as LinkPreviewJob).previewId);
      case "cleanup":
        return { removed: await cleanupMedia() };
      case "link-preview-prune":
        return { pruned: await pruneUnusedLinkPreviews() };
      case "relocate":
        return relocateMedia();
      case "purge":
        return archiveAndPurge();
      case "expire":
        return expireEvidence();
      case "reconcile":
        return reconcileMediaStorage().then((run) => failIfUnfinished(run, run.failed, "leftover files couldn't be deleted"));
      case "data-export":
        // Queued before exports had their own queue (#390).
        return enqueueDataExport((job.data as DataExportJob).exportId);
      case "data-export-expire":
        return expireDataExports().then((run) => failIfUnfinished(run, run.kept, "data export files couldn't be deleted"));
      case "account-deletion":
        return finalizeDueAccountDeletions().then((run) => failIfUnfinished(run, run.failed, "accounts couldn't be deleted", run.error));
      case "deleted-communities":
        return { hidden: await hideDeletedCommunityPhotos() };
      case "notifications-prune":
        return { pruned: await pruneOldNotifications(), expiredInvites: await expireOldInvites() };
      case "geoip-update":
        return updateGeoipDatabases();
      case "legal-records-expire":
        return expireActivityRecords();
      case "messages-expire":
        return eraseExpiredMessages();
      case "two-factor":
        return runTwoFactorMaintenance();
      case "event-notify":
        return notifyEventMembers((job.data as EventNotifyJob).eventId);
      case "push-send":
        // From a version before pushes had their own queue (#391), which sends them now.
        return removeOldPushSchedule();
      default:
        throw new UnrecoverableError(`Unknown media job: ${job.name}`);
    }
  },
  { connection: redisConnection(), concurrency, lockDuration: 60_000 }
);

// One export at a time, next to the jobs above (#390). It starts over when its
// worker stops, so it may be interrupted twice, for example by deploys.
const exportWorker = new Worker(
  EXPORT_QUEUE,
  async (job: Job) => buildDataExport((job.data as DataExportJob).exportId),
  { connection: redisConnection(), concurrency: 1, lockDuration: 60_000, maxStalledCount: 2 }
);

/** Ends a push run after its current requests, so a deploy doesn't cut it off and repeat them. */
const stopping = new AbortController();
const pushWorker = new Worker(
  PUSH_QUEUE,
  async (job: Job) => {
    switch (job.name) {
      case "push-send":
        return sendPendingPushes({ signal: stopping.signal });
      case "push-receipts":
        return checkPushReceipts(job.data as PushReceiptsJob);
      default:
        throw new UnrecoverableError(`Unknown push job: ${job.name}`);
    }
  },
  { connection: redisConnection(), concurrency: 1 }
);

// Emails nobody waits for (#452). A few at once, so one slow send doesn't hold up a password reset.
const emailWorker = new Worker(
  EMAIL_QUEUE,
  async (job: Job, token?: string) => (job.name === "prune" ? { pruned: await pruneFailedEmails() } : processEmailJob(job, token)),
  { connection: redisConnection(), concurrency: 3 }
);

for (const w of [worker, exportWorker, pushWorker, emailWorker]) {
  w.on("failed", (job, error) => void handleFailedJob(job, error));
  w.on("completed", (job) => void noteJobSuccess(job));
  w.on("error", (error) => reportError(`${w.name} worker`, error, { log: `${w.name} worker error` }));
}

await startSchedules();

console.log(
  `media worker ready: concurrency ${concurrency}, antivirus ${isScannerEnabled() ? "on" : "off"}`
);

async function shutdown(signal: string) {
  console.log(`media worker: ${signal}, finishing current jobs...`);
  stopping.abort();
  await Promise.all([worker.close(), exportWorker.close(), pushWorker.close(), emailWorker.close()]);
  await Promise.all([mediaQueue().close(), exportQueue().close(), pushQueue().close(), emailQueue().close()]);
  await prisma.$disconnect();
  process.exit(0);
}
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
