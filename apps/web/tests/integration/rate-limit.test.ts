import Redis from "ioredis";
import { describe, expect, it } from "vitest";
import { registerUser, resendVerificationEmail } from "@/lib/services/account";
import {
  __forceRedisDownForTests,
  checkRateLimit,
  clearRateLimit,
  isRateLimited,
  loginAccountRateLimit,
  loginRateLimit,
  recordRateLimitHit,
} from "@/lib/rate-limit";
import { sendPasswordResetEmail } from "@/lib/mail";
import { requestPasswordReset } from "@/lib/services/password-reset";
import { reportUser } from "@/lib/services/reports";
import { makeUser } from "./factories";
import { search } from "@/lib/services/search";
import { parseSearchParams } from "@aresocial/shared/validations/search";

/**
 * Rate limits need Redis. Locally they are skipped when it isn't running;
 * CI sets REQUIRE_REDIS so a missing Redis fails the run instead.
 */
async function redisAvailable() {
  const redis = new Redis(process.env.REDIS_URL!, { lazyConnect: true, maxRetriesPerRequest: 1, enableOfflineQueue: false });
  try {
    await redis.connect();
    await redis.ping();
    return true;
  } catch {
    return false;
  } finally {
    redis.disconnect();
  }
}

const hasRedis = await redisAvailable();
if (!hasRedis && process.env.REQUIRE_REDIS) throw new Error("REQUIRE_REDIS is set but Redis is unreachable.");

describe.skipIf(!hasRedis)("rate limits (Redis)", () => {
  it("allows 3 registrations per IP per 10 minutes", async () => {
    const ip = "203.0.113.7";
    const attempt = () => registerUser({}, ip); // invalid input still spends an attempt

    for (let i = 0; i < 3; i++) expect(await attempt()).toMatchObject({ ok: false, code: "INVALID", error: expect.stringMatching(/^Validation failed/) });
    expect(await attempt()).toMatchObject({
      ok: false,
      code: "RATE_LIMITED",
      error: "Too many registrations from this IP. Please try again later.",
    });

    // Another IP is unaffected.
    expect(await registerUser({}, "203.0.113.8")).toMatchObject({ ok: false, code: "INVALID" });
  });

  it("allows one verification resend per IP per 5 minutes", async () => {
    const ip = "203.0.113.9";
    expect(await resendVerificationEmail("ghost@example.test", ip)).toMatchObject({ ok: true });
    expect(await resendVerificationEmail("ghost@example.test", ip)).toMatchObject({
      ok: false,
      code: "RATE_LIMITED",
      error: "Too many emails sent. Please wait before trying again.",
    });
  });

  it("allows 5 password-reset requests per IP per 15 minutes", async () => {
    const ip = "203.0.113.10";
    const attempt = () => requestPasswordReset({ email: "ghost@example.test" }, ip);

    for (let i = 0; i < 5; i++) expect((await attempt()).ok).toBe(true);
    expect(await attempt()).toMatchObject({ ok: false, code: "RATE_LIMITED" });
  });

  it("sends one reset email per address per 5 minutes, without saying so", async () => {
    const user = await makeUser();
    const first = await requestPasswordReset({ email: user.email }, "203.0.113.11");
    const second = await requestPasswordReset({ email: user.email }, "203.0.113.12");

    // The second answer is the same, so it doesn't reveal that the account exists.
    expect(second).toEqual(first);
    expect(sendPasswordResetEmail).toHaveBeenCalledTimes(1);
  });

  it("allows 10 reports per user per 10 minutes", async () => {
    const reporter = await makeUser();
    const targets = await Promise.all(Array.from({ length: 11 }, () => makeUser()));
    const report = (i: number) => reportUser(reporter.id, targets[i].id, { category: "SPAM" });

    for (let i = 0; i < 10; i++) expect((await report(i)).ok).toBe(true);
    expect(await report(10)).toMatchObject({ ok: false, code: "RATE_LIMITED" });
    // Repeating an open report isn't refused by the limit.
    expect(await report(0)).toMatchObject({ ok: true, data: { duplicate: true } });
  });

  it("allows 60 searches per minute per IP when logged out", async () => {
    const viewer = { viewerId: null, ip: "203.0.113.20" };
    const params = parseSearchParams({ q: "chess" });
    for (let i = 0; i < 60; i++) expect((await search(params, viewer)).ok).toBe(true);
    expect(await search(params, viewer)).toMatchObject({ ok: false, code: "RATE_LIMITED" });
  });

  it("allows 5 login attempts per key per minute", async () => {
    const key = "login-test-key";
    for (let i = 0; i < 5; i++) expect(await checkRateLimit(loginRateLimit, key)).toEqual({ success: true });
    expect(await checkRateLimit(loginRateLimit, key)).toEqual({ success: false });
  });
});

describe("rate limits without Redis (#199)", () => {
  it("keep counting in memory instead of switching off", async () => {
    __forceRedisDownForTests(true);
    try {
      const key = `redis-down-${Date.now()}`;
      for (let i = 0; i < 5; i++) expect(await checkRateLimit(loginRateLimit, key)).toEqual({ success: true });
      expect(await checkRateLimit(loginRateLimit, key)).toEqual({ success: false });
      // Another key is unaffected.
      expect(await checkRateLimit(loginRateLimit, `${key}-other`)).toEqual({ success: true });
    } finally {
      __forceRedisDownForTests(false);
    }
  });

  it("keep the per-account failed sign-in limit (#160)", async () => {
    __forceRedisDownForTests(true);
    try {
      const key = `acct-down-${Date.now()}`;
      expect(await isRateLimited(loginAccountRateLimit, key)).toBe(false);
      for (let i = 0; i < 10; i++) await recordRateLimitHit(loginAccountRateLimit, key);
      expect(await isRateLimited(loginAccountRateLimit, key)).toBe(true);
      await clearRateLimit(loginAccountRateLimit, key);
      expect(await isRateLimited(loginAccountRateLimit, key)).toBe(false);
    } finally {
      __forceRedisDownForTests(false);
    }
  });
});
