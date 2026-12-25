import Redis from "ioredis";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { __closeEmailCounterForTests, countEmail, emailCountKey, emailDailyLimit } from "@/lib/email-counter";
import { redisAvailable } from "./api-helpers";

/** The daily email count (#406), shared by every process through Redis. */

const hasRedis = await redisAvailable();
if (!hasRedis && process.env.REQUIRE_REDIS) throw new Error("REQUIRE_REDIS is set but Redis is unreachable.");

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  __closeEmailCounterForTests();
});

describe.skipIf(!hasRedis)("countEmail", () => {
  const redis = new Redis(process.env.REDIS_URL!, { lazyConnect: true });
  beforeEach(() => redis.del(emailCountKey()));
  afterAll(() => redis.disconnect());

  it("warns once at 70% and once at the limit, and keeps counting", async () => {
    vi.stubEnv("EMAIL_DAILY_LIMIT", "10");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    for (let i = 0; i < 6; i++) await countEmail();
    expect(warn).not.toHaveBeenCalled();
    // At the same moment, as the website and the worker would.
    await Promise.all(Array.from({ length: 9 }, () => countEmail()));

    expect(warn.mock.calls).toEqual([["WARNING: 7 of today's 10 emails are used."]]);
    expect(error.mock.calls).toEqual([[expect.stringContaining("the daily email limit is reached: 10 of 10")]]);
    expect(await redis.get(emailCountKey())).toBe("15");
    expect(await redis.ttl(emailCountKey())).toBeGreaterThan(86_400);
  });

  it("only counts when no limit is set", async () => {
    vi.stubEnv("EMAIL_DAILY_LIMIT", "");
    const error = vi.spyOn(console, "error");
    const warn = vi.spyOn(console, "warn");
    for (let i = 0; i < 3; i++) await countEmail();
    expect(await redis.get(emailCountKey())).toBe("3");
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });
});

it("doesn't fail when Redis can't be reached", async () => {
  vi.stubEnv("REDIS_URL", "redis://127.0.0.1:1/10");
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  await expect(countEmail()).resolves.toBeUndefined();
  expect(error).toHaveBeenCalledWith("An email couldn't be counted:", expect.any(String));
});

it("starts a new count each day, and ignores a limit that isn't a positive whole number", () => {
  expect(emailCountKey(new Date("2026-12-25T23:59:59Z"))).toBe("emails:2026-12-25");
  expect(emailCountKey(new Date("2026-12-26T00:00:00Z"))).toBe("emails:2026-12-26");
  expect(emailDailyLimit({ EMAIL_DAILY_LIMIT: "1000000" })).toBe(1_000_000);
  for (const value of [undefined, "", "0", "-5", "many", "1.5"]) expect(emailDailyLimit({ EMAIL_DAILY_LIMIT: value })).toBeNull();
});
