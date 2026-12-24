/**
 * Media worker: `pnpm worker:media`. Consumes the "media" queue that the
 * web app fills (see src/lib/media/queue.ts and docs/media/README.md).
 *
 * Run as many copies as you need, on any machine that reaches Postgres,
 * Redis and the S3 store. Each copy processes MEDIA_WORKER_CONCURRENCY jobs
 * at once. In production run it in its own container: no inbound network,
 * a non-root user, and CPU/memory limits, since it is the one process that
 * parses untrusted files and fetches user-given links (link previews).
 */
import sharp from "sharp";
import { checkDeployEnv } from "@/lib/deploy-env";
import { UnrecoverableError, Worker, type Job } from "bullmq";
import {
  MEDIA_QUEUE,
  mediaQueue,
  redisConnection,
  type DataExportJob,
  type EventNotifyJob,
  type LinkPreviewJob,
  type ProcessMediaJob,
} from "@/lib/media/queue";
import { failLinkPreview, fetchLinkPreview } from "@/lib/media/link-preview-fetcher";
import { pruneUnusedLinkPreviews } from "@/lib/media/link-preview-store";
import { failMedia, processMedia } from "@/lib/media/processor";
import {
  archiveEvidence,
  cleanupMedia,
  expireEvidence,
  purgeDeletedMedia,
  reconcileMediaStorage,
  relocateMedia,
} from "@/lib/services/media";
import { buildDataExport, expireDataExports, failDataExport } from "@/lib/services/data-export";
import { notifyEventMembers } from "@/lib/services/events";
import { pruneOldNotifications } from "@/lib/services/notifications";
import { pushProvider, sendPendingPushes } from "@/lib/services/push";
import { finalizeDueAccountDeletions } from "@/lib/services/account-deletion-final";
import { hideDeletedCommunityPhotos } from "@/lib/services/deleted-communities";
import { getMediaConfig } from "@/lib/media/config";
import { isScannerEnabled } from "@/lib/media/clamav";
import { prisma } from "@/lib/prisma";
import { updateGeoipDatabases } from "@/lib/geoip-update";
import { expireActivityRecords } from "@/lib/services/legal-records";
import { eraseExpiredMessages } from "@/lib/services/messages";
import { runTwoFactorMaintenance } from "@/lib/services/two-factor";

// A deployed worker stops here when a setting it needs is missing (#249).
// First, so the error lists all of them and not only the storage ones.
checkDeployEnv("worker");

// Fail fast on a missing setting instead of failing every job.
getMediaConfig();

// libvips: no cross-job cache (memory stays flat), and let concurrency come
// from the job count rather than every job grabbing every core.
sharp.cache(false);
sharp.concurrency(Math.max(1, Number(process.env.MEDIA_SHARP_THREADS || 2)));

const concurrency = Math.max(1, Number(process.env.MEDIA_WORKER_CONCURRENCY || 2));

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
        return { moved: await relocateMedia() };
      case "purge":
        // Archive first: evidence must leave the public bucket before anything else.
        return { archived: await archiveEvidence(), purged: await purgeDeletedMedia() };
      case "expire":
        return expireEvidence();
      case "reconcile":
        return reconcileMediaStorage();
      case "data-export":
        return buildDataExport((job.data as DataExportJob).exportId);
      case "data-export-expire":
        return expireDataExports();
      case "account-deletion":
        return finalizeDueAccountDeletions();
      case "deleted-communities":
        return { hidden: await hideDeletedCommunityPhotos() };
      case "notifications-prune":
        return { pruned: await pruneOldNotifications() };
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
        return sendPendingPushes();
      default:
        throw new UnrecoverableError(`Unknown media job: ${job.name}`);
    }
  },
  { connection: redisConnection(), concurrency, lockDuration: 60_000 }
);

worker.on("failed", async (job, error) => {
  if (!job) return;
  console.error(`media job ${job.name}:${job.id} failed (attempt ${job.attemptsMade})`, error);
  const outOfRetries = job.attemptsMade >= (job.opts.attempts ?? 1);
  if (job.name === "process" && outOfRetries) {
    await failMedia((job.data as ProcessMediaJob).mediaId, "Processing failed. Please try again.").catch(() => {});
  }
  if (job.name === "link-preview" && outOfRetries) {
    await failLinkPreview((job.data as LinkPreviewJob).previewId).catch(() => {});
  }
  if (job.name === "data-export" && outOfRetries) {
    await failDataExport((job.data as DataExportJob).exportId).catch(() => {});
  }
});

worker.on("error", (error) => console.error("media worker error", error));

// Job schedulers are idempotent, so every worker can upsert them.
const HOUR = 60 * 60 * 1000;
await mediaQueue().upsertJobScheduler("media-cleanup", { every: HOUR }, { name: "cleanup" });
// Moves renditions whose access changed (removed posts) out of the public bucket.
await mediaQueue().upsertJobScheduler("media-relocate", { every: 60 * 1000 }, { name: "relocate" });
// Archives evidence of deleted media and deletes queued objects.
await mediaQueue().upsertJobScheduler("media-purge", { every: 60 * 1000 }, { name: "purge" });
// Erases evidence past MEDIA_EVIDENCE_RETENTION_DAYS (not on legal hold).
await mediaQueue().upsertJobScheduler("media-expire", { every: 24 * HOUR }, { name: "expire" });
// Safety net for objects whose row is gone without an outbox entry.
await mediaQueue().upsertJobScheduler("media-reconcile", { every: 24 * HOUR }, { name: "reconcile" });
// Deletes "Download your data" ZIPs past their expiry (#157).
await mediaQueue().upsertJobScheduler("data-export-expire", { every: HOUR }, { name: "data-export-expire" });
// Deletes link previews no post has used for 30 days, with their images (#104).
await mediaQueue().upsertJobScheduler("link-preview-prune", { every: 24 * HOUR }, { name: "link-preview-prune" });
// Deletes notifications past NOTIFICATION_RETENTION_DAYS (#62).
await mediaQueue().upsertJobScheduler("notifications-prune", { every: 24 * HOUR }, { name: "notifications-prune" });
// Final deletion of accounts past their 30-day grace period (#144). An
// account that fails is retried on the next run.
await mediaQueue().upsertJobScheduler("account-deletion", { every: 24 * HOUR }, { name: "account-deletion" });
// Hides the photos of communities deleted too long ago to restore (#399).
await mediaQueue().upsertJobScheduler("deleted-communities", { every: 24 * HOUR }, { name: "deleted-communities" });
// Deletes activity records past LEGAL_RECORD_RETENTION_DAYS, unless on legal hold (#267).
await mediaQueue().upsertJobScheduler("legal-records-expire", { every: 24 * HOUR }, { name: "legal-records-expire" });
// Erases the text of direct messages deleted or removed longer ago than
// MEDIA_EVIDENCE_RETENTION_DAYS, unless on legal hold or still reported (#59).
await mediaQueue().upsertJobScheduler("messages-expire", { every: 24 * HOUR }, { name: "messages-expire" });
// Moderators' 2FA resets take effect after 72 hours; spent sign-in challenges go (#348).
await mediaQueue().upsertJobScheduler("two-factor", { every: HOUR }, { name: "two-factor" });
// Push notifications (#273): what's new since each phone's last push.
// Off unless PUSH_NOTIFICATIONS=expo: no push provider is chosen yet.
if (pushProvider() === "expo") {
  await mediaQueue().upsertJobScheduler("push-send", { every: 10 * 1000 }, { name: "push-send", opts: { attempts: 1 } });
} else {
  await mediaQueue().removeJobScheduler("push-send");
}
// Fresh GeoLite2 files for session locations (#266); does nothing without a MaxMind key.
await mediaQueue().upsertJobScheduler("geoip-update", { every: 7 * 24 * HOUR }, { name: "geoip-update" });

console.log(
  `media worker ready: concurrency ${concurrency}, antivirus ${isScannerEnabled() ? "on" : "off"}`
);

async function shutdown(signal: string) {
  console.log(`media worker: ${signal}, finishing current jobs...`);
  await worker.close();
  await mediaQueue().close();
  await prisma.$disconnect();
  process.exit(0);
}
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
