import type { Job } from "bullmq";
import Redis from "ioredis";
import { JOB_SCHEDULES, lateAfterMs, type JobSchedule } from "@/lib/job-schedules";
import { emailQueue, mediaQueue } from "@/lib/media/queue";
import { buildRedisOptions } from "@/lib/redis-options";

/**
 * Do the worker's repeating jobs succeed? (#453)
 *
 * One failure a day never reaches the media health check's limit, so each
 * success is noted here, and GET /api/health/jobs reports the jobs that
 * haven't had one for too long. Apart from the media check, because a deploy
 * is rolled back on any problem that one reports.
 */

/** A Redis hash: schedule id -> time of the last success, or of the first start until there is one. */
export const JOB_SUCCESS_KEY = "aresocial:job-success";

let client: Redis | null = null;

function redis(): Redis {
  if (!client) {
    // Connects on first use, and the first command waits for that.
    client = new Redis({ ...buildRedisOptions(), enableOfflineQueue: true });
    client.on("error", () => {});
  }
  return client;
}

/** For the worker, at its start: adds every schedule. Safe to repeat, and with several workers. */
export async function startSchedules(now = Date.now()): Promise<void> {
  for (const { id, name, queue, every } of JOB_SCHEDULES) {
    if (queue === "emails") await emailQueue().upsertJobScheduler(id, { every }, { name, opts: { removeOnComplete: true } });
    else await mediaQueue().upsertJobScheduler(id, { every }, { name });
  }
  try {
    // A new job counts from now, not as late. A known one keeps its time.
    await Promise.all(JOB_SCHEDULES.map(({ id }) => redis().hsetnx(JOB_SUCCESS_KEY, id, now)));
  } catch (error) {
    console.error("the start of the repeating jobs couldn't be noted", error);
  }
}

/** Worker "completed" event: notes the time when it was a repeating job. Never throws. */
export async function noteJobSuccess(job: Pick<Job, "name" | "queueName">, now = Date.now()): Promise<void> {
  const schedule = JOB_SCHEDULES.find(({ name, queue }) => name === job.name && queue === job.queueName);
  if (!schedule) return;
  try {
    await redis().hset(JOB_SUCCESS_KEY, schedule.id, now);
  } catch (error) {
    console.error(`the success of ${schedule.id} couldn't be noted`, error);
  }
}

/**
 * For jobs that go on after an error and count what they couldn't do: fails
 * the job at the end, so that it isn't noted as a success. BullMQ tries it
 * again soon, and the next run does the same. `cause`: one of the errors, for the report.
 */
export function failIfUnfinished<T>(result: T, unfinished: number, what: string, cause?: unknown): T {
  if (unfinished > 0) throw new Error(`${unfinished} ${what}`, { cause });
  return result;
}

export type JobHealth = {
  healthy: boolean;
  problems: string[];
  /** `since`: the last success, or the first start until there is one. Null: the worker hasn't started since this job was added, or Redis was emptied. */
  jobs: { id: string; since: string | null; late: boolean }[];
  checkedAt: string;
};

const ago = (ms: number) => {
  const hours = Math.floor(ms / 3_600_000);
  return hours < 48 ? `${hours} hours` : `${Math.floor(hours / 24)} days`;
};

export function jobHealth(noted: Record<string, string>, now: number, schedules: JobSchedule[] = JOB_SCHEDULES): JobHealth {
  const problems: string[] = [];
  const jobs = schedules.map((schedule) => {
    const at = Number(noted[schedule.id]) || null;
    const late = at === null || now - at > lateAfterMs(schedule);
    if (at === null) problems.push(`${schedule.id} isn't scheduled: restart the worker.`);
    else if (late) problems.push(`${schedule.id} hasn't succeeded for ${ago(now - at)}.`);
    return { id: schedule.id, since: at === null ? null : new Date(at).toISOString(), late };
  });
  return { healthy: problems.length === 0, problems, jobs, checkedAt: new Date(now).toISOString() };
}

/** Rejects within seconds when Redis is down. */
export async function getJobHealth(now = Date.now()): Promise<JobHealth> {
  return jobHealth(await redis().hgetall(JOB_SUCCESS_KEY), now);
}
