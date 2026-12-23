import { Queue, type ConnectionOptions } from "bullmq";

/**
 * Media job queue (BullMQ on the app's Redis). The web app only enqueues;
 * `pnpm worker:media` consumes. Workers scale independently of the web
 * servers and never share their CPU.
 */

export const MEDIA_QUEUE = "media";

export type ProcessMediaJob = { mediaId: string };
export type LinkPreviewJob = { previewId: string };
export type DataExportJob = { exportId: string };
export type EventNotifyJob = { eventId: string };
export type MediaJobName =
  | "process"
  | "link-preview"
  | "cleanup"
  | "relocate"
  | "purge"
  | "expire"
  | "reconcile"
  | "data-export"
  | "data-export-expire"
  | "event-notify"
  | "push-send";

export function redisConnection(): ConnectionOptions {
  return {
    url: process.env.REDIS_URL || "redis://127.0.0.1:6379",
    // Required by BullMQ for blocking commands.
    maxRetriesPerRequest: null,
  };
}

const globalForQueue = globalThis as unknown as { mediaQueue?: Queue };

export function mediaQueue(): Queue {
  globalForQueue.mediaQueue ??= new Queue(MEDIA_QUEUE, {
    connection: redisConnection(),
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: "exponential", delay: 5_000 },
      // Keep Redis small: results live in Postgres.
      removeOnComplete: { age: 60 * 60, count: 1_000 },
      removeOnFail: { age: 24 * 60 * 60, count: 5_000 },
    },
  });
  return globalForQueue.mediaQueue;
}

/** Queues processing; the job id is the media id, so a retried "complete" never queues twice. */
export async function enqueueProcessMedia(mediaId: string) {
  await mediaQueue().add("process", { mediaId } satisfies ProcessMediaJob, { jobId: `process-${mediaId}` });
}

/** Fetches a link preview (#104). Callers claim the row first, so one fetch runs at a time. */
export async function enqueueLinkPreview(previewId: string) {
  await mediaQueue().add("link-preview", { previewId } satisfies LinkPreviewJob, { attempts: 2 });
}

/**
 * Asks a worker to move renditions whose access changed right away, instead
 * of waiting for the next scheduled sweep. Concurrent runs are harmless.
 */
export async function enqueueRelocateMedia() {
  await mediaQueue().add("relocate", {});
}

/**
 * Builds a "Download your data" ZIP (#157). The job id is the export id, so
 * a request is never built twice. Size and time limits fail it for good
 * (UnrecoverableError); other errors are retried.
 */
export async function enqueueDataExport(exportId: string) {
  await mediaQueue().add("data-export", { exportId } satisfies DataExportJob, { jobId: `data-export-${exportId}` });
}

/**
 * Notifies a new event's community members in batches (#204). The job id is
 * the event id, so it is queued once; a retry skips members already notified.
 */
export async function enqueueEventNotifications(eventId: string) {
  await mediaQueue().add("event-notify", { eventId } satisfies EventNotifyJob, { jobId: `event-notify-${eventId}` });
}
