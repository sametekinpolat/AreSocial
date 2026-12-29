import { Queue, Worker, type Job } from "bullmq";
import sharp from "sharp";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { redisAvailable } from "./api-helpers";
import { expectFail, expectOk, hoursFromNow, join, makeCommunity, makeUser } from "./factories";
import { GET as healthRoute } from "@/app/api/health/route";
import { GET as mediaHealthRoute } from "@/app/api/health/media/route";
import { enqueueLinkPreview, EXPORT_QUEUE, MEDIA_QUEUE, mediaQueue, withMediaQueue } from "@/lib/media/queue";
import { sendEmailLater } from "@/lib/email-queue";
import { sendTwoFactorLockedEmail } from "@/lib/mail";
import { processMedia } from "@/lib/media/processor";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, passwordConfirmRateLimit } from "@/lib/rate-limit";
import { listen, signalUnread } from "@/lib/realtime/bus";
import { requestDataExport } from "@/lib/services/data-export";
import { createEvent } from "@/lib/services/events";
import { completeUpload, createUpload } from "@/lib/services/media";

/**
 * Requests while Redis is away (#448), with the real queue. Everything in
 * this file reaches Redis through a proxy that the tests stop or freeze;
 * `direct` is the way around it.
 */
const { proxy, direct } = await vi.hoisted(async () => {
  const { redisProxy } = await import("../helpers/redis-proxy");
  const direct = process.env.REDIS_URL!;
  const proxy = await redisProxy(direct);
  // Before the imports: rate-limit.ts connects when it's loaded.
  process.env.REDIS_URL = proxy.url;
  return { proxy, direct };
});

const uploads = vi.hoisted(() => new Map<string, Buffer>());
vi.mock("@/lib/media/storage", () => ({
  SourceTooLargeError: class extends Error {},
  pingStorage: vi.fn(async () => true),
  presignUpload: vi.fn(async (key: string) => ({ url: `https://s3.test/${key}`, headers: {}, expiresIn: 300 })),
  headUpload: vi.fn(async (key: string) => (uploads.has(key) ? { size: uploads.get(key)!.byteLength } : null)),
  readUpload: vi.fn(async (key: string) => uploads.get(key) ?? null),
  putRendition: vi.fn(async () => {}),
  deleteUploads: vi.fn(async () => {}),
  deleteRenditions: vi.fn(async () => {}),
}));

const hasRedis = await redisAvailable();
if (!hasRedis && process.env.REQUIRE_REDIS) throw new Error("REQUIRE_REDIS is set but Redis is unreachable.");

/** The app gives up on a request after 15 s. */
const ANSWER_MS = 10_000;

const queues = globalThis as unknown as { mediaQueue?: Queue; webMediaQueue?: Queue; webExportQueue?: Queue; webEmailQueue?: Queue };
const inspect = new Queue(MEDIA_QUEUE, { connection: { url: direct } });
const inspectExports = new Queue(EXPORT_QUEUE, { connection: { url: direct } });

/** The next call opens a new connection, as after a restart. */
async function forgetQueues() {
  const open = [queues.mediaQueue, queues.webMediaQueue, queues.webExportQueue, queues.webEmailQueue];
  queues.mediaQueue = queues.webMediaQueue = queues.webExportQueue = queues.webEmailQueue = undefined;
  await Promise.all(open.map((queue) => queue?.close()));
}

const outages = {
  "never reached": async () => {
    await forgetQueues();
    await proxy.stop();
  },
  stopped: async () => {
    await withMediaQueue((queue) => queue.getJobCounts("waiting"));
    await proxy.stop();
  },
  frozen: async () => {
    await withMediaQueue((queue) => queue.getJobCounts("waiting"));
    proxy.freeze();
  },
};

async function restoreRedis() {
  await proxy.start();
  proxy.resume();
}

const queueWorks = () => withMediaQueue((queue) => queue.getJobCounts("waiting"));
const queueRecovers = () => vi.waitFor(queueWorks, { timeout: 15_000, interval: 200 });

async function answersInTime<T>(run: () => Promise<T>): Promise<T> {
  const started = Date.now();
  const result = await run();
  expect(Date.now() - started).toBeLessThan(ANSWER_MS);
  return result;
}

async function startUpload(userId: string) {
  const body = await sharp({ create: { width: 300, height: 200, channels: 3, background: "#c85028" } }).jpeg().toBuffer();
  const { id } = expectOk(await createUpload(userId, { purpose: "POST_IMAGE", mimeType: "image/jpeg", size: body.byteLength }));
  const { sourceKey } = await prisma.media.findUniqueOrThrow({ where: { id } });
  uploads.set(sourceKey, body);
  return id;
}
const uploadStatus = async (id: string) => (await prisma.media.findUniqueOrThrow({ where: { id } })).status;

const mediaHealth = () =>
  mediaHealthRoute(new Request("https://web.test/api/health/media", { headers: { authorization: "Bearer health-token" } }));

describe.skipIf(!hasRedis)("while Redis is away (#448)", () => {
  let errors: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    Object.assign(process.env, {
      S3_ACCESS_KEY_ID: "test",
      S3_SECRET_ACCESS_KEY: "test",
      S3_UPLOAD_BUCKET: "uploads",
      S3_MEDIA_BUCKET: "media",
      S3_VAULT_BUCKET: "vault",
      MEDIA_PUBLIC_BASE_URL: "https://media.test",
      MEDIA_HEALTH_TOKEN: "health-token",
    });
    errors = vi.spyOn(console, "error").mockImplementation(() => {});
    await inspect.obliterate({ force: true });
    await queueRecovers();
  });
  afterEach(async () => {
    await restoreRedis();
    vi.restoreAllMocks();
  });
  afterAll(async () => {
    await forgetQueues();
    await inspect.obliterate({ force: true });
    await inspect.close();
    await inspectExports.obliterate({ force: true });
    await inspectExports.close();
    await proxy.stop();
  });

  describe.each(Object.entries(outages))("%s", (_name, takeAway) => {
    it("creates the event once and notifies its members in the request", async () => {
      const owner = await makeUser();
      const member = await makeUser();
      const community = await makeCommunity(owner);
      await join(member, community);
      await takeAway();

      const input = {
        communityId: community.id,
        communityName: community.name,
        title: "Study night",
        description: "",
        startTime: hoursFromNow(24),
        endTime: hoursFromNow(26),
      };
      expectOk(await answersInTime(() => createEvent(owner.id, input)));
      expect(await prisma.event.count()).toBe(1);
      expect(await prisma.notification.findMany({ select: { userId: true } })).toEqual([{ userId: member.id }]);
    });

    it("puts the upload back, and 'complete' works once Redis is back", async () => {
      const user = await makeUser();
      const id = await startUpload(user.id);
      await takeAway();

      const failed = await answersInTime(() => completeUpload(user.id, id));
      expectFail(failed, "INTERNAL");
      expect(failed).toMatchObject({ error: "Upload could not be finished. Please try again." });
      expect(await uploadStatus(id)).toBe("PENDING");

      await restoreRedis();
      await queueRecovers();
      expect(expectOk(await completeUpload(user.id, id)).status).toBe("processing");
      expect(await inspect.getJob(`process-${id}`)).toBeTruthy();
    });

    it("removes the data export request, so the next one is accepted", async () => {
      const user = await makeUser();
      await takeAway();

      expectFail(await answersInTime(() => requestDataExport(user.id)), "INTERNAL");
      expect(await prisma.dataExport.count()).toBe(0);

      await restoreRedis();
      await queueRecovers();
      const { id } = expectOk(await requestDataExport(user.id));
      expect(await inspectExports.getJob(`data-export-${id}`)).toBeTruthy();
    });

    it("sends a background email directly, without the caller waiting (#452)", async () => {
      for (const key of ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD"]) vi.stubEnv(key, "1");
      try {
        await takeAway();
        const started = Date.now();
        await sendEmailLater("two-factor-locked", { to: "ada@example.test" });
        expect(Date.now() - started).toBeLessThan(500);
        await vi.waitFor(() => expect(sendTwoFactorLockedEmail).toHaveBeenCalledExactlyOnceWith("ada@example.test"), { timeout: ANSWER_MS });
      } finally {
        vi.unstubAllEnvs();
      }
    });

    it("answers 503 on both health routes", async () => {
      await takeAway();
      const [media, app] = await answersInTime(() => Promise.all([mediaHealth(), healthRoute()]));
      expect(media.status).toBe(503);
      expect(await media.json()).toEqual({ healthy: false, problems: ["Redis or the database couldn't be reached."] });
      expect(app.status).toBe(503);
      expect(await app.json()).toMatchObject({ checks: { database: true, redis: false } });

      await restoreRedis();
      await queueRecovers();
      expect((await healthRoute()).status).toBe(200);
    });

    it("logs one line when the outage starts and one when it ends", async () => {
      const info = vi.spyOn(console, "info").mockImplementation(() => {});
      await takeAway();
      await expect(queueWorks()).rejects.toThrow();
      await expect(queueWorks()).rejects.toThrow();
      await restoreRedis();
      await queueRecovers();
      await queueWorks();

      const lines = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.filter(([line]) => String(line).includes("job queue"));
      expect(lines(errors)).toEqual([[expect.stringContaining("The job queue is unreachable")]]);
      expect(lines(info)).toEqual([[expect.stringContaining("The job queue is reachable again")]]);
    });
  });

  it("doesn't add a job later when Redis was never reached", async () => {
    await outages["never reached"]();
    await expect(withMediaQueue((queue) => queue.add("process", {}, { jobId: "late" }))).rejects.toThrow();
    await restoreRedis();
    await queueRecovers();
    expect(await inspect.getJob("late")).toBeFalsy();
  });

  it("fetches a link preview once Redis is back", async () => {
    await outages["never reached"]();
    const added = enqueueLinkPreview("preview-1");
    await restoreRedis();
    await added;
    expect((await inspect.getWaiting()).map((job) => job.data)).toEqual([{ previewId: "preview-1" }]);
  });

  it("recovers when Redis froze during the first connection", async () => {
    await forgetQueues();
    proxy.freeze();
    await expect(queueWorks()).rejects.toThrow();
    // Long enough for the handshake's own commands to time out.
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    await expect(queueWorks()).rejects.toThrow();
    await restoreRedis();
    await queueRecovers();
  });

  it("replaces a queue whose first handshake failed", async () => {
    await forgetQueues();
    vi.spyOn(Queue.prototype, "waitUntilReady").mockRejectedValue(new Error("Command timed out"));
    await expect(queueWorks()).rejects.toThrow("Command timed out");
    vi.mocked(Queue.prototype.waitUntilReady).mockRestore();
    expect(queues.webMediaQueue).toBeUndefined();
    await queueWorks();
  });

  it("lets an upload finish after a late job found nothing to do", async () => {
    const user = await makeUser();
    const id = await startUpload(user.id);
    await outages.frozen();
    expectFail(await completeUpload(user.id, id), "INTERNAL");

    // Redis thaws and accepts the job after all.
    await restoreRedis();
    await vi.waitFor(async () => expect(await inspect.getJob(`process-${id}`)).toBeTruthy(), { timeout: 5_000 });

    const results: string[] = [];
    const worker = new Worker(MEDIA_QUEUE, async (job: Job<{ mediaId: string }>) => processMedia(job.data.mediaId), {
      connection: { url: direct, maxRetriesPerRequest: null },
    });
    worker.on("completed", (_job, result) => void results.push(result));
    try {
      await vi.waitFor(() => expect(results).toEqual(["skipped"]), { timeout: 10_000 });
      await queueRecovers();
      expectOk(await completeUpload(user.id, id));
      await vi.waitFor(() => expect(results).toEqual(["skipped", "ready"]), { timeout: 10_000 });
      expect(await uploadStatus(id)).toBe("READY");
    } finally {
      await worker.close();
    }
  });

  it("keeps rate limits and this process's live updates while Redis is frozen", async () => {
    const heard = vi.fn();
    const stop = listen("user-1", heard);
    await checkRateLimit(passwordConfirmRateLimit, "warm-up");
    await signalUnread(["someone-else"]);
    proxy.freeze();

    const attempts = await answersInTime(() =>
      Promise.all(Array.from({ length: 6 }, () => checkRateLimit(passwordConfirmRateLimit, "frozen")))
    );
    expect(attempts.filter((attempt) => attempt.success)).toHaveLength(5);

    await answersInTime(() => signalUnread(["user-1"]));
    expect(heard).toHaveBeenCalledWith({ unreadChanged: true });
    stop();
  });

  it("keeps the worker's queue waiting until Redis is back", async () => {
    await outages["never reached"]();
    const added = mediaQueue().add("cleanup", {}, { jobId: "worker-job" });
    const first = await Promise.race([added.then(() => "added"), new Promise((resolve) => setTimeout(() => resolve("waiting"), 4_000))]);
    expect(first).toBe("waiting");
    await restoreRedis();
    await added;
    expect(await inspect.getJob("worker-job")).toBeTruthy();
  });
});
