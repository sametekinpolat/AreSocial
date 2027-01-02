import type { Job, JobsOptions } from "bullmq";
import { emailGroup, sendQueuedEmail, type EmailJobData, type EmailJobInput, type EmailJobName } from "@/lib/email-jobs";
import { emailQueue, withEmailQueue } from "@/lib/media/queue";
import { reportError } from "@/lib/report-error";
import { smtpConfigured } from "@/lib/smtp";

/** 8 attempts, 30 seconds apart at first and twice as long each time: about an hour. */
const ATTEMPTS = 8;
const RETRY_MS = 30_000;
/** Failed jobs hold an address, so they don't stay. */
const KEEP_FAILED_MS = 24 * 60 * 60_000;

/**
 * Asking again while an earlier request waits for its next attempt replaces
 * it, so the new one is tried at once.
 */
function onlyOne(name: EmailJobName, data: { to: string; userId?: string }): JobsOptions {
  if (name === "password-reset") return { deduplication: { id: `${name}-${data.userId}`, replace: true } };
  if (name === "sign-up-link") return { deduplication: { id: `${name}-${data.to}`, replace: true } };
  return {};
}

/**
 * Hands an email nobody waits for to the worker (#452). Never throws and
 * returns at once, so neither an answer nor its timing depends on it. When
 * the queue can't be reached, the email is sent from here, once.
 */
export async function sendEmailLater<N extends EmailJobName>(name: N, input: EmailJobInput<N>, now = new Date()): Promise<void> {
  const data = { ...input, at: now.toISOString() } as EmailJobData<N>;
  // Only logs the link, so it works without a worker.
  if (!smtpConfigured()) return sendOnce(name, data);
  void withEmailQueue((queue) =>
    queue.add(name, data, {
      priority: emailGroup(name).priority,
      attempts: ATTEMPTS,
      backoff: { type: "exponential", delay: RETRY_MS },
      removeOnComplete: true,
      removeOnFail: { age: KEEP_FAILED_MS / 1000, count: 1_000 },
      ...onlyOne(name, data),
    })
  ).catch(() => sendOnce(name, data));
}

async function sendOnce<N extends EmailJobName>(name: N, data: EmailJobData<N>): Promise<void> {
  try {
    await sendQueuedEmail(name, data);
  } catch (error) {
    reportError(`email ${name}`, error, { log: `Email ${name} failed` });
  }
}

/** Since when a waiting job could have run: not while it was held back or due for a retry. */
export function emailWaitingSince(job: Pick<Job, "timestamp" | "processedOn" | "attemptsMade" | "data">): number {
  const retryAt = job.processedOn && job.attemptsMade ? job.processedOn + RETRY_MS * 2 ** (job.attemptsMade - 1) : 0;
  return Math.max(job.timestamp, retryAt, (job.data as EmailJobData).heldUntil ?? 0);
}

/** Run hourly by the worker: BullMQ itself only removes old failures when another job fails. */
export async function pruneFailedEmails(): Promise<number> {
  return (await emailQueue().clean(KEEP_FAILED_MS, 1_000, "failed")).length;
}
