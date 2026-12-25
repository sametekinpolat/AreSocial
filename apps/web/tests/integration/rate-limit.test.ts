import Redis from "ioredis";
import { describe, expect, it, vi } from "vitest";
import { registerUser, resendVerificationEmail } from "@/lib/services/account";
import {
  __forceRedisDownForTests,
  checkRateLimit,
  clearRateLimit,
  isRateLimited,
  loginAccountRateLimit,
  passwordConfirmRateLimit,
  registerDailyRateLimit,
  resendAddressRateLimit,
  __resetLimitForTests,
  recordRateLimitHit,
} from "@/lib/rate-limit";
import { sendPasswordResetEmail, sendSignUpAttemptEmail, sendVerificationEmail } from "@/lib/mail";
import { requestPasswordReset } from "@/lib/services/password-reset";
import { reportUser } from "@/lib/services/reports";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { limitTestIp } from "./api-helpers";
import { AGREED, makeUser } from "./factories";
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

const STRONG = "correct-Horse-battery-staple-91";
const signUp = (username: string, ip: string, email = `${username}@example.test`) =>
  registerUser({ email, username, password: STRONG, confirmPassword: STRONG, ...AGREED }, ip);

describe.skipIf(!hasRedis)("rate limits (Redis)", () => {
  it("lets 100 people sign up from one network in 10 minutes (#406)", async () => {
    const ip = limitTestIp();
    const attempt = () => registerUser({}, ip); // invalid input still spends an attempt

    for (let i = 0; i < 99; i++) expect(await attempt()).toMatchObject({ ok: false, code: "INVALID" });
    expect(await signUp("hundredth", ip)).toMatchObject({ ok: true });
    expect(await signUp("next", ip)).toMatchObject({
      ok: false,
      code: "RATE_LIMITED",
      error: "Many people are signing up from this network. Please try again in a few minutes.",
    });

    // Another network is unaffected.
    expect(await registerUser({}, limitTestIp())).toMatchObject({ ok: false, code: "INVALID" });
  });

  it("stops a network after 1,000 sign-up attempts in a day (#406)", async () => {
    const ip = limitTestIp();
    await registerDailyRateLimit.penalty(ip, 999);
    expect(await registerUser({}, ip)).toMatchObject({ code: "INVALID" });
    expect(await registerUser({}, ip)).toMatchObject({ code: "RATE_LIMITED", error: expect.stringContaining("today") });
  });

  it("counts an IPv6 /64 block as one network (#406)", async () => {
    const block = `2001:db8:${Math.floor(Math.random() * 65_536).toString(16)}:${Math.floor(Math.random() * 65_536).toString(16)}`;
    for (let i = 0; i < 100; i++) expect(await registerUser({}, `${block}::${i.toString(16)}`)).toMatchObject({ code: "INVALID" });
    expect(await registerUser({}, `${block}:1:2:3:4`)).toMatchObject({ code: "RATE_LIMITED" });
  });

  it("lets different people on one network resend, and one address only after the wait (#406)", async () => {
    const ip = limitTestIp();
    for (let i = 0; i < 20; i++) expect(await resendVerificationEmail(`person${i}@example.test`, ip)).toMatchObject({ ok: true });
    // Written differently and from elsewhere, it is still the same address.
    expect(await resendVerificationEmail(" Person0@Example.test ", limitTestIp())).toMatchObject({
      ok: false,
      code: "RATE_LIMITED",
      error: "Please wait a minute before asking for another email.",
    });
  });

  it("sends one address at most 5 sign-up emails an hour, whichever networks ask (#406)", async () => {
    expect(await signUp("ada", limitTestIp())).toMatchObject({ ok: true });
    // Signing up doesn't start the wait for the first resend.
    const resend = () => resendVerificationEmail("ada@example.test", limitTestIp());
    for (let i = 0; i < AUTH_LIMITS.signUpEmailsPerHour - 1; i++) {
      expect(await resend()).toMatchObject({ ok: true });
      await __resetLimitForTests(resendAddressRateLimit); // a minute passes
    }
    await vi.waitFor(() => expect(sendVerificationEmail).toHaveBeenCalledTimes(AUTH_LIMITS.signUpEmailsPerHour));

    expect(await resend()).toMatchObject({ ok: false, code: "RATE_LIMITED", error: expect.stringContaining("spam folder") });
    expect(await signUp("ada", limitTestIp())).toMatchObject({ ok: false, code: "RATE_LIMITED" });
    expect(sendVerificationEmail).toHaveBeenCalledTimes(AUTH_LIMITS.signUpEmailsPerHour);
  });

  it("refuses known and unknown addresses in the same way (#406)", async () => {
    await makeUser({ email: "member@example.test", username: "member" });
    const answers = async (email: string) => {
      const all = [];
      for (let i = 0; i <= AUTH_LIMITS.signUpEmailsPerHour; i++) all.push(await signUp("newcomer", limitTestIp(), email));
      all.push(await resendVerificationEmail(email, limitTestIp()), await resendVerificationEmail(email, limitTestIp()));
      return JSON.stringify(all).replaceAll(email, "EMAIL");
    };
    const known = await answers("member@example.test");
    expect(known).toContain("RATE_LIMITED");
    expect(await answers("nobody@example.test")).toBe(known);
    expect(sendSignUpAttemptEmail).toHaveBeenCalledTimes(AUTH_LIMITS.signUpEmailsPerHour);
  });

  it("doesn't use up an address's emails for a taken username (#406)", async () => {
    await makeUser({ username: "taken" });
    for (let i = 0; i <= AUTH_LIMITS.signUpEmailsPerHour; i++) {
      expect(await signUp("taken", limitTestIp(), "ada@example.test")).toMatchObject({ code: "CONFLICT" });
    }
    expect(await signUp("ada", limitTestIp())).toMatchObject({ ok: true });
  });

  it("allows 30 password-reset requests per network per 15 minutes", async () => {
    const ip = limitTestIp();
    const attempt = () => requestPasswordReset({ email: "ghost@example.test" }, ip);

    for (let i = 0; i < 30; i++) expect((await attempt()).ok).toBe(true);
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

  it("allows 5 password confirmations per account and change per minute", async () => {
    const key = "confirm-test-key";
    for (let i = 0; i < 5; i++) expect(await checkRateLimit(passwordConfirmRateLimit, key)).toEqual({ success: true });
    expect(await checkRateLimit(passwordConfirmRateLimit, key)).toEqual({ success: false });
  });
});

describe("rate limits without Redis (#199)", () => {
  it("keep counting in memory instead of switching off", async () => {
    __forceRedisDownForTests(true);
    try {
      const key = `redis-down-${Date.now()}`;
      for (let i = 0; i < 5; i++) expect(await checkRateLimit(passwordConfirmRateLimit, key)).toEqual({ success: true });
      expect(await checkRateLimit(passwordConfirmRateLimit, key)).toEqual({ success: false });
      // Another key is unaffected.
      expect(await checkRateLimit(passwordConfirmRateLimit, `${key}-other`)).toEqual({ success: true });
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
