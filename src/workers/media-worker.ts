/**
 * Media worker: `npm run worker:media`. Consumes the "media" queue that the
 * web app fills (see src/lib/media/queue.ts and docs/media/README.md).
 *
 * Run as many copies as you need, on any machine that reaches Postgres,
 * Redis and the S3 store. Each copy processes MEDIA_WORKER_CONCURRENCY jobs
 * at once. In production run it in its own container: no inbound network,
 * a non-root user, and CPU/memory limits, since it is the one process that
 * parses untrusted files.
 */
import sharp from "sharp";
import { UnrecoverableError, Worker, type Job } from "bullmq";
import { MEDIA_QUEUE, mediaQueue, redisConnection, type ProcessMediaJob } from "@/lib/media/queue";
import { failMedia, processMedia } from "@/lib/media/processor";
import { cleanupMedia, purgeDeletedMedia, reconcileMediaStorage } from "@/lib/services/media";
import { getMediaConfig } from "@/lib/media/config";
import { isScannerEnabled } from "@/lib/media/clamav";
import { prisma } from "@/lib/prisma";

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
      case "cleanup":
        return { removed: await cleanupMedia() };
      case "purge":
        return { purged: await purgeDeletedMedia() };
      case "reconcile":
        return reconcileMediaStorage();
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
});

worker.on("error", (error) => console.error("media worker error", error));

// Job schedulers are idempotent, so every worker can upsert them.
const HOUR = 60 * 60 * 1000;
await mediaQueue().upsertJobScheduler("media-cleanup", { every: HOUR }, { name: "cleanup" });
// Deletes the objects of deleted Media rows (the MediaDeletion outbox).
await mediaQueue().upsertJobScheduler("media-purge", { every: 5 * 60 * 1000 }, { name: "purge" });
// Safety net for objects whose row is gone without an outbox entry.
await mediaQueue().upsertJobScheduler("media-reconcile", { every: 24 * HOUR }, { name: "reconcile" });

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
