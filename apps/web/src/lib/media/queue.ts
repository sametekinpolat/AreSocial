import { Queue, type ConnectionOptions, type JobsOptions } from "bullmq";
import { FAIL_FAST_REDIS } from "@/lib/redis-options";
import { withTimeout } from "@/lib/with-timeout";

/**
 * Media job queue (BullMQ on the app's Redis). The web app only enqueues;
 * `pnpm worker:media` consumes. Workers scale independently of the web
 * servers and never share their CPU.
 */

export const MEDIA_QUEUE = "media";
/** "Download your data" on its own, so a long export never holds up the rest (#390). */
export const EXPORT_QUEUE = "exports";
/** Push notifications on their own: one run at a time, and no slot taken from the rest (#391). */
export const PUSH_QUEUE = "pushes";
/** Emails nobody waits for (email-queue.ts), so that a long job never holds up a password reset (#452). */
export const EMAIL_QUEUE = "emails";
type QueueName = typeof MEDIA_QUEUE | typeof EXPORT_QUEUE | typeof PUSH_QUEUE | typeof EMAIL_QUEUE;

export type ProcessMediaJob = { mediaId: string };
export type LinkPreviewJob = { previewId: string };
export type DataExportJob = { exportId: string };
export type EventNotifyJob = { eventId: string };
/** `sent` pairs Expo's ticket id with our PushToken id; `sentAt` is when the tokens were read (ISO). */
export type PushReceiptsJob = { sentAt: string; sent: [ticketId: string, pushTokenId: string][] };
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
  | "event-notify";

/** The worker's connection: waits for Redis as long as it takes. */
export function redisConnection(): ConnectionOptions {
  return {
    url: process.env.REDIS_URL || "redis://127.0.0.1:6379",
    // Required by BullMQ for blocking commands.
    maxRetriesPerRequest: null,
  };
}

const globalForQueue = globalThis as unknown as {
  mediaQueue?: Queue;
  exportQueue?: Queue;
  pushQueue?: Queue;
  emailQueue?: Queue;
  webMediaQueue?: Queue;
  webExportQueue?: Queue;
  webPushQueue?: Queue;
  webEmailQueue?: Queue;
};

function createQueue(name: QueueName, connection: ConnectionOptions): Queue {
  return new Queue(name, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: "exponential", delay: 5_000 },
      // Keep Redis small: results live in Postgres.
      removeOnComplete: { age: 60 * 60, count: 1_000 },
      removeOnFail: { age: 24 * 60 * 60, count: 5_000 },
    },
  });
}

/**
 * The queue that waits for Redis without a limit: for the worker's schedules
 * and jobs no request waits for. Everything else uses `withMediaQueue`.
 */
export function mediaQueue(): Queue {
  return (globalForQueue.mediaQueue ??= createQueue(MEDIA_QUEUE, redisConnection()));
}

/** The same for exports. */
export function exportQueue(): Queue {
  return (globalForQueue.exportQueue ??= createQueue(EXPORT_QUEUE, redisConnection()));
}

/** The same for pushes. */
export function pushQueue(): Queue {
  return (globalForQueue.pushQueue ??= createQueue(PUSH_QUEUE, redisConnection()));
}

/** The same for emails. */
export function emailQueue(): Queue {
  return (globalForQueue.emailQueue ??= createQueue(EMAIL_QUEUE, redisConnection()));
}

/** How long a request waits for the queue's connection to Redis. */
const QUEUE_CONNECT_MS = 2_000;

const WEB_SLOTS = {
  [MEDIA_QUEUE]: "webMediaQueue",
  [EXPORT_QUEUE]: "webExportQueue",
  [PUSH_QUEUE]: "webPushQueue",
  [EMAIL_QUEUE]: "webEmailQueue",
} as const;

function webQueue(name: QueueName): Queue {
  const slot = WEB_SLOTS[name];
  const open = globalForQueue[slot];
  if (open) return open;
  const queue = createQueue(name, { ...redisConnection(), ...FAIL_FAST_REDIS });
  globalForQueue[slot] = queue;
  // Failures reach the caller through the command; without a listener BullMQ prints each retry.
  queue.on("error", () => {});
  // BullMQ keeps a failed first handshake for good, so the next call needs a new queue.
  queue.waitUntilReady().catch(() => {
    if (globalForQueue[slot] === queue) globalForQueue[slot] = undefined;
    queue.close().catch(() => {});
  });
  return queue;
}

/** When Redis was last found unreachable; null while it works. */
let queueDownSince: number | null = null;

/**
 * Runs `work` on the queue, and rejects within seconds when Redis is down,
 * never reached or not answering (#448), so callers can use their fallback.
 * The connection is checked first: a job refused because Redis was never
 * reached isn't added later. Logs once when an outage starts and once when
 * it ends.
 */
export function withMediaQueue<T>(work: (queue: Queue) => Promise<T>): Promise<T> {
  return withQueue(MEDIA_QUEUE, work);
}

/** The same for exports. */
export function withExportQueue<T>(work: (queue: Queue) => Promise<T>): Promise<T> {
  return withQueue(EXPORT_QUEUE, work);
}

/** The same for pushes. */
export function withPushQueue<T>(work: (queue: Queue) => Promise<T>): Promise<T> {
  return withQueue(PUSH_QUEUE, work);
}

/** The same for emails. */
export function withEmailQueue<T>(work: (queue: Queue) => Promise<T>): Promise<T> {
  return withQueue(EMAIL_QUEUE, work);
}

async function withQueue<T>(name: QueueName, work: (queue: Queue) => Promise<T>): Promise<T> {
  try {
    const queue = webQueue(name);
    await withTimeout(queue.waitUntilReady(), QUEUE_CONNECT_MS);
    const result = await work(queue);
    if (queueDownSince !== null) {
      console.info(`The job queue is reachable again after ${Math.round((Date.now() - queueDownSince) / 1000)}s.`);
      queueDownSince = null;
    }
    return result;
  } catch (error) {
    if (queueDownSince === null) {
      queueDownSince = Date.now();
      console.error(`ERROR: The job queue is unreachable. Reason: ${error instanceof Error ? error.message : String(error)}`);
    }
    throw error;
  }
}

/** Adds one job, or rejects within seconds. */
async function enqueue(name: MediaJobName, data: object, options?: JobsOptions): Promise<void> {
  await withMediaQueue((queue) => queue.add(name, data, options));
}

/**
 * Queues processing; the job id is the media id, so a retried "complete"
 * never queues twice. Finished jobs go at once: a late job that found
 * nothing to do would otherwise block that retry (#448).
 */
export async function enqueueProcessMedia(mediaId: string) {
  await enqueue("process", { mediaId } satisfies ProcessMediaJob, { jobId: `process-${mediaId}`, removeOnComplete: true });
}

/**
 * Fetches a link preview (#104). Callers claim the row first, so one fetch
 * runs at a time. Unlike the others it waits for Redis: no request waits for
 * it, and nothing else would fetch the preview later (#448).
 */
export async function enqueueLinkPreview(previewId: string) {
  await mediaQueue().add("link-preview", { previewId } satisfies LinkPreviewJob, { attempts: 2 });
}

/**
 * Asks a worker to move renditions whose access changed right away, instead
 * of waiting for the next scheduled sweep. Concurrent runs are harmless.
 */
export async function enqueueRelocateMedia() {
  await enqueue("relocate", {});
}

/**
 * Builds a "Download your data" ZIP (#157). The job id is the export id, so
 * a request is never built twice. Size and time limits fail it for good
 * (UnrecoverableError); other errors are retried.
 */
export async function enqueueDataExport(exportId: string) {
  await withExportQueue((queue) =>
    queue.add("data-export", { exportId } satisfies DataExportJob, { jobId: dataExportJobId(exportId) })
  );
}

const dataExportJobId = (exportId: string) => `data-export-${exportId}`;

/**
 * Whether an export's job is still waiting, running or due for a retry. For
 * the worker. Looks in the media queue too: exports were queued there before
 * #390.
 */
export async function isDataExportQueued(exportId: string): Promise<boolean> {
  const states = await Promise.all([exportQueue(), mediaQueue()].map((queue) => queue.getJobState(dataExportJobId(exportId))));
  return states.some((state) => !["completed", "failed", "unknown"].includes(state));
}

/**
 * Notifies a new event's community members in batches (#204). The job id is
 * the event id, so it is queued once; a retry skips members already notified.
 * `again` queues another run although the first finished (#411).
 */
export async function enqueueEventNotifications(eventId: string, { again = false } = {}) {
  await enqueue("event-notify", { eventId } satisfies EventNotifyJob, again ? undefined : { jobId: `event-notify-${eventId}` });
}

const PUSH_EVERY_MS = 10_000;
/** Expo suggests asking for receipts after 15 minutes; it keeps them for a day. */
const PUSH_RECEIPTS_AFTER_MS = 15 * 60_000;

/**
 * Starts or stops the "push-send" schedule (#391). For the worker, before it
 * takes jobs. Only one run is active at a time, however many workers there
 * are. Until 0.3.5 the schedule was on the media queue, and a rollback puts
 * it back there: it is removed here, or both would send every push.
 */
export async function schedulePushes(on: boolean): Promise<void> {
  await removeOldPushSchedule();
  await pushQueue().setGlobalConcurrency(1);
  if (on) {
    await pushQueue().upsertJobScheduler("push-send", { every: PUSH_EVERY_MS }, { name: "push-send", opts: { attempts: 1 } });
  } else {
    await pushQueue().removeJobScheduler("push-send");
  }
}

export async function removeOldPushSchedule(): Promise<void> {
  await mediaQueue().removeJobScheduler("push-send");
}

/** Asks for these pushes' receipts later (#391). */
export async function enqueuePushReceipts(data: PushReceiptsJob): Promise<void> {
  await withPushQueue((queue) =>
    queue.add("push-receipts", data, { delay: PUSH_RECEIPTS_AFTER_MS, backoff: { type: "exponential", delay: 60_000 } })
  );
}
