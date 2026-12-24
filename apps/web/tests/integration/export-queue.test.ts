import { Queue, Worker, type Job } from "bullmq";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { redisAvailable } from "./api-helpers";
import { makeImageUpload, makeUser } from "./factories";
import { handleFailedJob } from "@/lib/media/failed-jobs";
import {
  enqueueDataExport,
  EXPORT_QUEUE,
  exportQueue,
  isDataExportQueued,
  MEDIA_QUEUE,
  mediaQueue,
  redisConnection,
  withExportQueue,
  withMediaQueue,
} from "@/lib/media/queue";
import { prisma } from "@/lib/prisma";

/** The exports queue (#390) on a real Redis. */
vi.mock("@/lib/media/storage", () => ({
  SourceTooLargeError: class extends Error {},
  deleteObjects: vi.fn(async () => {}),
  deleteUploads: vi.fn(async () => {}),
}));

const hasRedis = await redisAvailable();
if (!hasRedis && process.env.REQUIRE_REDIS) throw new Error("REQUIRE_REDIS is set but Redis is unreachable.");

describe.skipIf(!hasRedis)("the exports queue (#390)", () => {
  const workers: Worker[] = [];
  const clear = () => Promise.all([exportQueue(), mediaQueue()].map((queue: Queue) => queue.obliterate({ force: true })));
  beforeEach(async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await clear();
  });
  afterEach(async () => {
    await Promise.all(workers.splice(0).map((worker) => worker.close(true)));
    vi.restoreAllMocks();
  });
  afterAll(async () => {
    await clear();
    await Promise.all([exportQueue().close(), mediaQueue().close()]);
    await Promise.all([withExportQueue((queue) => queue.close()), withMediaQueue((queue) => queue.close())]);
  });

  const start = (queue: string, work: (job: Job) => Promise<unknown>, options = {}) => {
    const worker = new Worker(queue, work, { connection: redisConnection(), ...options });
    worker.on("error", () => {});
    workers.push(worker);
    return worker;
  };

  it("takes no slot from other jobs", async () => {
    await enqueueDataExport("a");
    expect(await mediaQueue().getJobCounts("waiting")).toEqual({ waiting: 0 });
    expect((await exportQueue().getWaiting()).map((job) => job.data)).toEqual([{ exportId: "a" }]);
  });

  it("knows whether an export's job is still waiting, in either queue", async () => {
    expect(await isDataExportQueued("a")).toBe(false);
    await enqueueDataExport("a");
    await mediaQueue().add("data-export", { exportId: "b" }, { jobId: "data-export-b" });
    expect(await isDataExportQueued("a")).toBe(true);
    expect(await isDataExportQueued("b")).toBe(true);

    start(EXPORT_QUEUE, async () => {});
    await vi.waitFor(async () => expect(await isDataExportQueued("a")).toBe(false), { timeout: 10_000 });
  });

  it("passes on an export queued before it had its own queue", async () => {
    await mediaQueue().add("data-export", { exportId: "a" }, { jobId: "data-export-a" });
    const built: string[] = [];
    start(MEDIA_QUEUE, (job) => enqueueDataExport(job.data.exportId));
    start(EXPORT_QUEUE, async (job) => void built.push(job.data.exportId));
    await vi.waitFor(() => expect(built).toEqual(["a"]), { timeout: 10_000 });
  });

  it("marks the work of a job whose worker stopped too often as failed", async () => {
    const user = await makeUser();
    const { id: exportId } = await prisma.dataExport.create({ data: { userId: user.id } });
    const { id: mediaId } = await makeImageUpload(user, { status: "PROCESSING" });
    await exportQueue().add("data-export", { exportId }, { attempts: 3 });
    await exportQueue().add("process", { mediaId }, { attempts: 3 });

    const taken = vi.fn();
    const stopped = start(EXPORT_QUEUE, () => (taken(), new Promise(() => {})), {
      concurrency: 2,
      lockDuration: 1_000,
      stalledInterval: 500,
    });
    await vi.waitFor(() => expect(taken).toHaveBeenCalledTimes(2), { timeout: 10_000 });
    await stopped.close(true);

    const next = start(EXPORT_QUEUE, async () => {}, { maxStalledCount: 0, stalledInterval: 500 });
    next.on("failed", (job, error) => void handleFailedJob(job, error));
    await vi.waitFor(
      async () => {
        expect((await prisma.dataExport.findUniqueOrThrow({ where: { id: exportId } })).status).toBe("FAILED");
        expect((await prisma.media.findUniqueOrThrow({ where: { id: mediaId } })).status).toBe("FAILED");
      },
      { timeout: 15_000, interval: 200 }
    );
  });

  it("changes nothing while a job will be tried again", async () => {
    const { id: exportId } = await prisma.dataExport.create({ data: { userId: (await makeUser()).id } });
    const job = { name: "data-export", id: "x", data: { exportId }, attemptsMade: 1, opts: { attempts: 3 } } as unknown as Job;
    const status = async () => (await prisma.dataExport.findUniqueOrThrow({ where: { id: exportId } })).status;
    await handleFailedJob(job, new Error("storage is down"));
    expect(await status()).toBe("PENDING");
    job.attemptsMade = 3;
    await handleFailedJob(job, new Error("storage is down"));
    expect(await status()).toBe("FAILED");
  });
});
