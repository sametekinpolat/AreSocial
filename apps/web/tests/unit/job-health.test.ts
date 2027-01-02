import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const noted = vi.hoisted(() => ({ read: vi.fn<() => Promise<Record<string, string>>>() }));
vi.mock("ioredis", () => ({
  default: class {
    on() {}
    hgetall = noted.read;
  },
}));

const { GET } = await import("@/app/api/health/jobs/route");
const { failIfUnfinished, jobHealth } = await import("@/lib/job-health");
const { JOB_SCHEDULES, lateAfterMs } = await import("@/lib/job-schedules");

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const NOW = Date.parse("2026-12-28T12:00:00Z");
const allAt = (time: number) => Object.fromEntries(JOB_SCHEDULES.map(({ id }) => [id, String(time)]));

describe("late jobs (#453)", () => {
  it("is healthy while every job succeeded lately", () => {
    expect(jobHealth(allAt(NOW - MINUTE), NOW)).toMatchObject({ healthy: true, problems: [] });
  });

  it("reports a daily job without a success for two days, and only that one", () => {
    const one = (time: number) => jobHealth({ ...allAt(NOW), "account-deletion": String(time) }, NOW);
    expect(one(NOW - 2 * DAY).healthy).toBe(true);
    const health = one(NOW - 2 * DAY - MINUTE);
    expect(health.healthy).toBe(false);
    expect(health.problems).toEqual(["account-deletion hasn't succeeded for 2 days."]);
    expect(health.jobs.filter((job) => job.late)).toEqual([{ id: "account-deletion", since: "2026-12-26T11:59:00.000Z", late: true }]);
  });

  it("gives a job that runs every minute half an hour, so a deploy isn't an alarm", () => {
    const limit = (id: string) => lateAfterMs(JOB_SCHEDULES.find((s) => s.id === id)!);
    expect(limit("media-purge")).toBe(30 * MINUTE);
    expect(limit("media-cleanup")).toBe(2 * HOUR);
    expect(limit("geoip-update")).toBe(14 * DAY);
  });

  it("reports a job the worker never scheduled", () => {
    const health = jobHealth({}, NOW);
    expect(health.problems).toHaveLength(JOB_SCHEDULES.length);
    expect(health.problems[0]).toBe("media-cleanup isn't scheduled: restart the worker.");
  });
});

describe("the schedules (#453)", () => {
  const worker = readFileSync(join(__dirname, "../../src/workers/media-worker.ts"), "utf8");

  it("have their own ids and names, and a job in the worker each", () => {
    expect(new Set(JOB_SCHEDULES.map((s) => s.id)).size).toBe(JOB_SCHEDULES.length);
    expect(new Set(JOB_SCHEDULES.map((s) => `${s.queue}:${s.name}`)).size).toBe(JOB_SCHEDULES.length);
    const unknown = JOB_SCHEDULES.filter((s) => s.queue === "media" && !worker.includes(`case "${s.name}":`));
    expect(unknown).toEqual([]);
  });
});

describe("jobs that finish what they can (#453)", () => {
  it("fail when something is left, and return their result otherwise", () => {
    expect(failIfUnfinished({ deleted: 2 }, 0, "accounts couldn't be deleted")).toEqual({ deleted: 2 });
    expect(() => failIfUnfinished({ deleted: 2 }, 1, "accounts couldn't be deleted")).toThrow("1 accounts couldn't be deleted");
  });

  it("pass on the error behind it, so the report can say what it was", () => {
    const cause = new Error("Storage down");
    expect(() => failIfUnfinished({}, 1, "accounts couldn't be deleted", cause)).toThrow(expect.objectContaining({ cause }));
  });
});

describe("GET /api/health/jobs (#453)", () => {
  afterEach(() => vi.unstubAllEnvs());
  const get = (token?: string) =>
    GET(new Request("http://localhost/api/health/jobs", { headers: token ? { authorization: `Bearer ${token}` } : {} }));

  it("doesn't exist without the token, or while none is set", async () => {
    vi.stubEnv("MEDIA_HEALTH_TOKEN", "");
    expect((await get("secret")).status).toBe(404);
    vi.stubEnv("MEDIA_HEALTH_TOKEN", "secret");
    expect((await get()).status).toBe(404);
    expect((await get("wrong!")).status).toBe(404);
  });

  it("answers 200 when all is well, and 503 when a job is late or Redis is down", async () => {
    vi.stubEnv("MEDIA_HEALTH_TOKEN", "secret");
    noted.read.mockResolvedValueOnce(allAt(Date.now()));
    expect((await get("secret")).status).toBe(200);

    noted.read.mockResolvedValueOnce({ ...allAt(Date.now()), "messages-expire": String(Date.now() - 3 * DAY) });
    const late = await get("secret");
    expect(late.status).toBe(503);
    expect((await late.json()).problems).toEqual(["messages-expire hasn't succeeded for 3 days."]);

    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    noted.read.mockRejectedValueOnce(new Error("down"));
    const down = await get("secret");
    expect([down.status, await down.json()]).toEqual([503, { healthy: false, problems: ["Redis couldn't be reached."] }]);
  });
});
