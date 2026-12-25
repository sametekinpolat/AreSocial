import { Worker, type Job } from "bullmq";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { redisAvailable } from "./api-helpers";
import {
  enqueuePushReceipts,
  MEDIA_QUEUE,
  mediaQueue,
  PUSH_QUEUE,
  pushQueue,
  redisConnection,
  removeOldPushSchedule,
  schedulePushes,
  withPushQueue,
} from "@/lib/media/queue";

/** The pushes queue (#391) on a real Redis. */
const hasRedis = await redisAvailable();
if (!hasRedis && process.env.REQUIRE_REDIS) throw new Error("REQUIRE_REDIS is set but Redis is unreachable.");

describe.skipIf(!hasRedis)("the pushes queue (#391)", () => {
  const workers: Worker[] = [];
  const clear = () => Promise.all([pushQueue(), mediaQueue()].map((queue) => queue.obliterate({ force: true })));
  const schedules = async () => ({
    media: (await mediaQueue().getJobSchedulers()).map((s) => s.key),
    pushes: (await pushQueue().getJobSchedulers()).map((s) => s.key),
  });
  /** What 0.3.5 does when its worker starts. */
  const oldWorkerStarts = (every = 10_000) =>
    mediaQueue().upsertJobScheduler("push-send", { every }, { name: "push-send", opts: { attempts: 1 } });
  const start = (queue: string, work: (job: Job) => Promise<unknown>, options = {}) => {
    const worker = new Worker(queue, work, { connection: redisConnection(), ...options });
    worker.on("error", () => {});
    workers.push(worker);
    return worker;
  };

  beforeEach(async () => void (await clear()));
  afterEach(async () => void (await Promise.all(workers.splice(0).map((worker) => worker.close(true)))));
  afterAll(async () => {
    await clear();
    await withPushQueue((queue) => queue.close());
    await Promise.all([pushQueue().close(), mediaQueue().close()]);
  });

  it("lets one run work at a time, however many workers there are", async () => {
    await schedulePushes(false);
    let active = 0;
    let most = 0;
    const done: string[] = [];
    const work = async (job: Job) => {
      most = Math.max(most, ++active);
      await new Promise((resolve) => setTimeout(resolve, 100));
      active--;
      done.push(job.id!);
    };
    await pushQueue().addBulk(Array.from({ length: 5 }, () => ({ name: "push-send", data: {} })));
    start(PUSH_QUEUE, work, { concurrency: 2 });
    start(PUSH_QUEUE, work, { concurrency: 2 });
    await vi.waitFor(() => expect(done).toHaveLength(5), { timeout: 15_000 });
    expect(most).toBe(1);
  });

  it("moves the schedule from the media queue, and stays the only one after a restart", async () => {
    await oldWorkerStarts();
    await schedulePushes(true);
    await schedulePushes(true);
    expect(await schedules()).toEqual({ media: [], pushes: ["push-send"] });
    // The job already waiting stays; the media worker ignores it (see below).
    expect(await mediaQueue().getJobCounts("delayed")).toEqual({ delayed: 0 });
  });

  it("has no schedule at all while pushes are off", async () => {
    await oldWorkerStarts();
    await schedulePushes(true);
    await schedulePushes(false);
    expect(await schedules()).toEqual({ media: [], pushes: [] });
  });

  it("stops an old schedule that comes back while this version runs", async () => {
    await schedulePushes(true);
    await oldWorkerStarts(200);
    const taken = vi.fn();
    start(MEDIA_QUEUE, async (job) => {
      taken(job.name);
      await removeOldPushSchedule();
    });
    await vi.waitFor(() => expect(taken).toHaveBeenCalled(), { timeout: 10_000 });
    await vi.waitFor(async () => expect((await schedules()).media).toEqual([]), { timeout: 5_000 });
    await new Promise((resolve) => setTimeout(resolve, 1_000));
    const calls = taken.mock.calls.length;
    await new Promise((resolve) => setTimeout(resolve, 1_000));
    expect(taken).toHaveBeenCalledTimes(calls);
  });

  it("asks for receipts 15 minutes later", async () => {
    const data = { sentAt: new Date().toISOString(), sent: [["ticket", "token"]] as [string, string][] };
    await enqueuePushReceipts(data);
    const [job] = await pushQueue().getDelayed();
    expect(job).toMatchObject({ name: "push-receipts", data, delay: 15 * 60 * 1000, opts: { attempts: 3 } });
  });
});
