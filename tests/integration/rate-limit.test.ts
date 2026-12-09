import Redis from "ioredis";
import { describe, expect, it } from "vitest";
import { registerUser, resendVerificationEmail } from "@/lib/services/account";
import { checkRateLimit, loginRateLimit } from "@/lib/rate-limit";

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

    for (let i = 0; i < 3; i++) expect((await attempt()).error).toMatch(/^Validation failed/);
    expect(await attempt()).toEqual({ error: "Too many registrations from this IP. Please try again later." });

    // Another IP is unaffected.
    expect((await registerUser({}, "203.0.113.8")).error).toMatch(/^Validation failed/);
  });

  it("allows one verification resend per IP per 5 minutes", async () => {
    const ip = "203.0.113.9";
    expect(await resendVerificationEmail("ghost@example.test", ip)).toEqual({ error: "User not found." });
    expect(await resendVerificationEmail("ghost@example.test", ip)).toEqual({
      error: "Too many emails sent. Please wait before trying again.",
    });
  });

  it("allows 5 login attempts per key per minute", async () => {
    const key = "login-test-key";
    for (let i = 0; i < 5; i++) expect(await checkRateLimit(loginRateLimit, key)).toEqual({ success: true });
    expect(await checkRateLimit(loginRateLimit, key)).toEqual({ success: false });
  });
});
