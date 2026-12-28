import { Worker } from "bullmq";
import Redis from "ioredis";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { redisAvailable } from "./api-helpers";
import { getJobHealth, JOB_SUCCESS_KEY, noteJobSuccess, startSchedules } from "@/lib/job-health";
import { JOB_SCHEDULES } from "@/lib/job-schedules";
import { emailQueue, MEDIA_QUEUE, mediaQueue, redisConnection } from "@/lib/media/queue";

/** The times of the last successes (#453) on a real Redis. */
const hasRedis = await redisAvailable();
if (!hasRedis && process.env.REQUIRE_REDIS) throw new Error("REQUIRE_REDIS is set but Redis is unreachable.");

const DAY = 24 * 60 * 60 * 1000;

describe.skipIf(!hasRedis)("job health (#453)", () => {
  const redis = new Redis(process.env.REDIS_URL!, { lazyConnect: true });
  const clear = async () => {
    await Promise.all([mediaQueue(), emailQueue()].map((queue) => queue.obliterate({ force: true })));
    await redis.del(JOB_SUCCESS_KEY);
  };
  beforeEach(clear);
  afterAll(async () => {
    await clear();
    redis.disconnect();
    await Promise.all([mediaQueue().close(), emailQueue().close()]);
  });

  it("adds every schedule, and a restart doesn't hide a late job", async () => {
    const now = Date.now();
    await startSchedules(now - 3 * DAY);
    const added = [...(await mediaQueue().getJobSchedulers()), ...(await emailQueue().getJobSchedulers())].map((s) => s.key);
    expect(added.sort()).toEqual(JOB_SCHEDULES.map((s) => s.id).sort());

    await startSchedules(now);
    expect((await getJobHealth(now)).problems).toContain("account-deletion hasn't succeeded for 3 days.");
  });

  it("notes a success, but not a failure or a job without a schedule", async () => {
    const now = Date.now();
    await startSchedules(now - 3 * DAY);
    // The schedules' first jobs are due at once; this test adds its own.
    await mediaQueue().obliterate({ force: true });
    const worker = new Worker(
      MEDIA_QUEUE,
      async (job) => {
        if (job.name === "account-deletion") throw new Error("1 accounts couldn't be deleted");
      },
      { connection: redisConnection() }
    );
    worker.on("error", () => {});
    const settled = new Promise<void>((resolve) => {
      let left = 3;
      const one = () => void (--left || resolve());
      worker.on("failed", one);
      worker.on("completed", (job) => void noteJobSuccess(job).then(one));
    });
    await mediaQueue().addBulk(["account-deletion", "messages-expire", "link-preview"].map((name) => ({ name, data: {}, opts: { attempts: 1 } })));
    await settled;
    await worker.close();

    const late = (await getJobHealth()).jobs.filter((job) => job.late).map((job) => job.id);
    expect(late).toContain("account-deletion");
    expect(late).not.toContain("messages-expire");
    expect(await redis.hgetall(JOB_SUCCESS_KEY)).not.toHaveProperty("link-preview");
  });
});
