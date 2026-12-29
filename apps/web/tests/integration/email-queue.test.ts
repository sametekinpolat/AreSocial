import { Worker } from "bullmq";
import Redis from "ioredis";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { redisAvailable } from "./api-helpers";
import { expectOk, makeGlobalModerator, makeUser } from "./factories";
import type { Prisma } from "@/generated/prisma/client";
import { __closeEmailCounterForTests, emailCountKey, nextEmailDay } from "@/lib/email-counter";
import { processEmailJob } from "@/lib/email-jobs";
import { emailWaitingSince, pruneFailedEmails, sendEmailLater } from "@/lib/email-queue";
import {
  sendAccountDeletedEmail,
  sendMoreSignInsEmail,
  sendNewSignInEmail,
  sendPasswordResetEmail,
  sendTwoFactorCodeEmail,
  sendTwoFactorLockedEmail,
  sendTwoFactorResetRequestedEmail,
  sendVerificationEmail,
} from "@/lib/mail";
import { EMAIL_QUEUE, emailQueue, redisConnection, withEmailQueue } from "@/lib/media/queue";
import { prisma } from "@/lib/prisma";
import { __resetLimitForTests, emailRateLimit, moreSignInsRateLimit, signInAlertRateLimit } from "@/lib/rate-limit";
import { registerUser, resendVerificationEmail } from "@/lib/services/account";
import { confirmNotMe, sendSignInAlert } from "@/lib/services/not-me";
import { checkPasswordResetToken, requestPasswordReset } from "@/lib/services/password-reset";
import { startWebSession } from "@/lib/services/sessions";
import { checkTwoFactorResetLink, requestTwoFactorReset } from "@/lib/services/two-factor";
import { EmailNotSentError } from "@/lib/smtp";

/** Background emails (#452) on a real Redis. Mail itself is mocked (setup.ts), so nothing is ever sent. */
const hasRedis = await redisAvailable();
if (!hasRedis && process.env.REQUIRE_REDIS) throw new Error("REQUIRE_REDIS is set but Redis is unreachable.");

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
const away = () => new EmailNotSentError({ code: "ESOCKET", syscall: "connect" });
const refused = () => new EmailNotSentError({ code: "EENVELOPE", responseCode: 550, command: "RCPT TO" });

let ipSeq = 0;
const ip = () => `10.45.2.${++ipSeq}`;

describe.skipIf(!hasRedis)("background emails (#452)", () => {
  const redis = new Redis(process.env.REDIS_URL!, { lazyConnect: true });
  const workers: Worker[] = [];
  let logs: ReturnType<typeof vi.spyOn>[] = [];

  beforeEach(async () => {
    for (const key of ["SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD"]) vi.stubEnv(key, "test");
    vi.stubEnv("SMTP_PORT", "587");
    vi.stubEnv("EMAIL_DAILY_LIMIT", "10");
    logs = (["log", "warn", "error"] as const).map((level) => vi.spyOn(console, level).mockImplementation(() => {}));
    await emailQueue().obliterate({ force: true });
    await redis.del(emailCountKey());
    for (const limit of [emailRateLimit, signInAlertRateLimit, moreSignInsRateLimit]) await __resetLimitForTests(limit);
  });
  afterEach(async () => {
    await stop();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });
  afterAll(async () => {
    await emailQueue().obliterate({ force: true });
    await redis.del(emailCountKey());
    redis.disconnect();
    __closeEmailCounterForTests();
    await withEmailQueue((queue) => queue.close());
    await emailQueue().close();
  });

  const stop = async () => void (await Promise.all(workers.splice(0).map((worker) => worker.close())));
  /** Jobs are added without the caller waiting for it. */
  const queued = (count = 1) =>
    vi.waitFor(async () => {
      const jobs = await emailQueue().getJobs(["prioritized", "delayed"]);
      expect(jobs).toHaveLength(count);
      return jobs;
    }, { timeout: 5_000 });
  /** Runs the worker until nothing is ready any more. */
  async function work() {
    const worker = new Worker(EMAIL_QUEUE, (job, token) => processEmailJob(job, token), { connection: redisConnection(), concurrency: 1 });
    worker.on("error", () => {});
    workers.push(worker);
    await vi.waitFor(async () => expect(await emailQueue().getJobCounts("prioritized", "active")).toEqual({ prioritized: 0, active: 0 }), {
      timeout: 10_000,
    });
    await stop();
  }
  /** Lets waiting retries and held emails run now. */
  async function workNow() {
    for (const job of await emailQueue().getDelayed()) await job.promote();
    await work();
  }
  const changed = async (data: Prisma.UserUpdateInput) => prisma.user.update({ where: { id: (await makeUser()).id }, data });
  const signIn = async (user: { id: string }) => (await startWebSession(user.id, { ip: null, userAgent: null }, 0))!;
  const useUp = (count: number) => redis.set(emailCountKey(), count);
  /** Everything Redis holds about the queue, as text. */
  async function redisText() {
    const keys = (await redis.keys(`bull:${EMAIL_QUEUE}:*`)).sort();
    const parts = await Promise.all(
      keys.map(async (key) => ((await redis.type(key)) === "hash" ? JSON.stringify(await redis.hgetall(key)) : key))
    );
    return parts.join("\n");
  }

  it("sends a password reset once the mail server is back, once, with a working link", async () => {
    const user = await makeUser();
    vi.mocked(sendPasswordResetEmail).mockRejectedValueOnce(away());
    expectOk(await requestPasswordReset({ email: user.email }, ip()));
    await queued();
    await work();

    const [job] = await queued();
    expect(job).toMatchObject({ attemptsMade: 1, delay: 30_000, opts: { attempts: 8 } });
    expect(await prisma.verificationToken.count()).toBe(0);

    await workNow();
    expect(sendPasswordResetEmail).toHaveBeenCalledTimes(2);
    const [to, token] = vi.mocked(sendPasswordResetEmail).mock.lastCall!;
    expect(to).toBe(user.email);
    expectOk(await checkPasswordResetToken(token));
    await queued(0);
  });

  it("keeps an earlier link until the new one is sent", async () => {
    const user = await makeUser();
    const request = () => sendEmailLater("password-reset", { to: user.email!, userId: user.id });
    await request();
    await queued();
    await work();
    const first = vi.mocked(sendPasswordResetEmail).mock.lastCall![1];

    vi.mocked(sendPasswordResetEmail).mockRejectedValueOnce(away());
    await request();
    await queued();
    await work();
    expectOk(await checkPasswordResetToken(first));

    await workNow();
    expect((await checkPasswordResetToken(first)).ok).toBe(false);
    expectOk(await checkPasswordResetToken(vi.mocked(sendPasswordResetEmail).mock.lastCall![1]));
  });

  it("tries at once when the person asks again, instead of adding a second email", async () => {
    const user = await makeUser();
    const request = () => sendEmailLater("password-reset", { to: user.email!, userId: user.id });
    vi.mocked(sendPasswordResetEmail).mockRejectedValueOnce(away());
    await request();
    await queued();
    await work();
    const [waiting] = await queued();

    await request();
    await vi.waitFor(async () => expect((await queued())[0].id).not.toBe(waiting.id), { timeout: 5_000 });
    await work();
    expect(sendPasswordResetEmail).toHaveBeenCalledTimes(2);
    await queued(0);
  });

  it("keeps links and tokens out of Redis and the logs", async () => {
    const user = await changed({ emailVerified: null, passwordHash: "x" });
    const moderator = await makeUser();
    await makeGlobalModerator(moderator);
    const protectedUser = await changed({ twoFactorEnabledAt: new Date() });
    for (const send of [sendPasswordResetEmail, sendVerificationEmail, sendNewSignInEmail, sendTwoFactorResetRequestedEmail]) {
      vi.mocked(send as () => Promise<void>).mockRejectedValue(away());
    }
    try {
      expectOk(await requestPasswordReset({ email: user.email }, ip()));
      expectOk(await resendVerificationEmail(user.email!, ip()));
      await sendSignInAlert("web", await signIn(user));
      expectOk(await requestTwoFactorReset(moderator.id, protectedUser.id, "Showed their student card"));
      await queued(4);
      const before = await redisText();
      await work();
      const all = [before, await redisText(), JSON.stringify(logs.flatMap((log) => log.mock.calls))].join("\n");

      const tokens = [
        vi.mocked(sendPasswordResetEmail).mock.lastCall![1],
        vi.mocked(sendVerificationEmail).mock.lastCall![1],
        vi.mocked(sendNewSignInEmail).mock.lastCall![1].notMeToken,
        vi.mocked(sendTwoFactorResetRequestedEmail).mock.lastCall![2],
      ];
      expect(all).toContain("password-reset");
      for (const token of tokens) {
        expect(token.length).toBeGreaterThan(20);
        expect(all).not.toContain(token);
      }
      expect(all).not.toMatch(/token=|https?:/);
    } finally {
      for (const send of [sendPasswordResetEmail, sendVerificationEmail, sendNewSignInEmail, sendTwoFactorResetRequestedEmail]) {
        vi.mocked(send as () => Promise<void>).mockReset().mockResolvedValue(undefined);
      }
    }
  });

  it("sends links first, then notices, then sign-in alerts", async () => {
    const user = await makeUser();
    const order: string[] = [];
    vi.mocked(sendNewSignInEmail).mockImplementationOnce(async () => void order.push("alert"));
    vi.mocked(sendTwoFactorLockedEmail).mockImplementationOnce(async () => void order.push("notice"));
    vi.mocked(sendPasswordResetEmail).mockImplementationOnce(async () => void order.push("link"));

    await sendSignInAlert("web", await signIn(user));
    await queued(1);
    await sendEmailLater("two-factor-locked", { to: user.email! });
    await queued(2);
    await sendEmailLater("password-reset", { to: user.email!, userId: user.id });
    await queued(3);
    await work();
    expect(order).toEqual(["link", "notice", "alert"]);
  });

  it("holds alerts back near the daily limit, while links and notices go out", async () => {
    const user = await makeUser();
    const signedInAt = new Date(Date.now() - 60_000);
    const sid = await signIn(user);
    await prisma.webSession.update({ where: { id: sid }, data: { createdAt: signedInAt } });
    await useUp(7);
    await sendSignInAlert("web", sid, signedInAt);
    await sendEmailLater("two-factor-locked", { to: user.email! });
    await sendEmailLater("password-reset", { to: user.email!, userId: user.id });
    await queued(3);
    await work();

    expect(sendPasswordResetEmail).toHaveBeenCalledTimes(1);
    expect(sendTwoFactorLockedEmail).toHaveBeenCalledTimes(1);
    expect(sendNewSignInEmail).not.toHaveBeenCalled();
    const [held] = await queued();
    // Waiting costs no attempt.
    expect(held).toMatchObject({ attemptsMade: 0, data: { heldUntil: nextEmailDay() } });

    // The next day, after the account got another address.
    await prisma.user.update({ where: { id: user.id }, data: { email: "new@example.test", emailVerified: new Date() } });
    await useUp(0);
    await workNow();
    expect(sendNewSignInEmail).toHaveBeenCalledExactlyOnceWith(user.email, expect.objectContaining({ at: signedInAt }));
    // The link knows the address changed after the sign-in: the reset link must not go to the new one.
    const { notMeToken } = vi.mocked(sendNewSignInEmail).mock.lastCall![1];
    expect(expectOk(await confirmNotMe(notMeToken, ip()))).toEqual({ next: "log_in" });
  });

  it("waits for the next day when the provider refuses an email at the limit", async () => {
    const user = await makeUser();
    await useUp(10);
    vi.mocked(sendPasswordResetEmail).mockRejectedValueOnce(refused());
    await sendEmailLater("password-reset", { to: user.email!, userId: user.id });
    await queued();
    await work();
    const [held] = await queued();
    expect(held).toMatchObject({ attemptsMade: 0, data: { heldUntil: nextEmailDay() } });
  });

  it("doesn't try an address again that is refused for good, and removes it after a day", async () => {
    vi.mocked(sendTwoFactorLockedEmail).mockRejectedValueOnce(refused());
    await sendEmailLater("two-factor-locked", { to: "gone@example.test" });
    await queued();
    await work();
    const [failed] = await emailQueue().getFailed();
    expect(failed).toMatchObject({ attemptsMade: 1, failedReason: "Email not sent (EENVELOPE 550)" });

    expect(await pruneFailedEmails()).toBe(0);
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + DAY + HOUR);
    expect(await pruneFailedEmails()).toBe(1);
  });

  it("drops what is too old: links after a day, the rest after a week", async () => {
    const user = await makeUser();
    const daysAgo = (days: number) => new Date(Date.now() - days * DAY - HOUR);
    await sendEmailLater("password-reset", { to: user.email!, userId: user.id }, daysAgo(1));
    await sendEmailLater("two-factor-locked", { to: user.email! }, daysAgo(1));
    await sendEmailLater("account-deleted", { to: user.email!, hadUniversityAddress: false }, daysAgo(7));
    await queued(3);
    await work();
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
    expect(sendAccountDeletedEmail).not.toHaveBeenCalled();
    expect(sendTwoFactorLockedEmail).toHaveBeenCalledTimes(1);
    expect(await emailQueue().getJobCounts("delayed", "failed", "completed")).toEqual({ delayed: 0, failed: 0, completed: 0 });
  });

  it("drops links that are no longer wanted", async () => {
    const moved = await makeUser();
    const verified = await makeUser();
    const moderator = await makeUser();
    await makeGlobalModerator(moderator);
    const kept = await changed({ twoFactorEnabledAt: new Date() });
    await sendEmailLater("password-reset", { to: "before@example.test", userId: moved.id });
    await sendEmailLater("sign-up-link", { to: verified.email! });
    expectOk(await requestTwoFactorReset(moderator.id, kept.id, "Showed their student card"));
    await prisma.user.update({ where: { id: kept.id }, data: { twoFactorResetAt: null } });
    await queued(3);
    await work();
    for (const send of [sendPasswordResetEmail, sendVerificationEmail, sendTwoFactorResetRequestedEmail]) expect(send).not.toHaveBeenCalled();
    expect(await prisma.verificationToken.count()).toBe(0);
  });

  it("gives the two-factor reset email a link that finds the reset", async () => {
    const moderator = await makeUser();
    await makeGlobalModerator(moderator);
    const user = await changed({ twoFactorEnabledAt: new Date() });
    const { takesEffectAt } = expectOk(await requestTwoFactorReset(moderator.id, user.id, "Showed their student card"));
    await queued();
    await work();
    const token = vi.mocked(sendTwoFactorResetRequestedEmail).mock.lastCall![2];
    expect(expectOk(await checkTwoFactorResetLink(token))).toEqual({ takesEffectAt });
  });

  it("tells about a sign-in that already ended, unless the account was secured or deleted", async () => {
    const alertFor = async (session: object, account: object = {}) => {
      vi.mocked(sendNewSignInEmail).mockClear();
      const user = await makeUser();
      const sid = await signIn(user);
      await sendSignInAlert("web", sid);
      await queued();
      await prisma.webSession.update({ where: { id: sid }, data: session });
      await prisma.user.update({ where: { id: user.id }, data: account });
      await work();
      return vi.mocked(sendNewSignInEmail).mock.calls.length;
    };
    const ended = (revokedReason: "LOGOUT" | "ACCOUNT_DELETION" | "PASSWORD_CHANGED" | "NOT_ME") => ({ revokedAt: new Date(), revokedReason });
    expect(await alertFor(ended("LOGOUT"))).toBe(1);
    expect(await alertFor(ended("ACCOUNT_DELETION"))).toBe(1);
    expect(await alertFor(ended("PASSWORD_CHANGED"))).toBe(0);
    expect(await alertFor(ended("NOT_ME"))).toBe(0);
    expect(await alertFor({}, { deletedAt: new Date() })).toBe(0);
  });

  it("sends 10 alerts an hour for one account, then one that says there were more", async () => {
    vi.stubEnv("EMAIL_DAILY_LIMIT", "");
    const user = await makeUser();
    for (let i = 0; i < 14; i++) await sendSignInAlert("web", await signIn(user));
    await queued(11);
    // Another account isn't affected.
    await sendSignInAlert("web", await signIn(await makeUser()));
    await queued(12);
    await work();
    expect(sendNewSignInEmail).toHaveBeenCalledTimes(11);
    expect(sendMoreSignInsEmail).toHaveBeenCalledExactlyOnceWith(user.email, { notMeToken: expect.any(String), notMeDays: 14 });
  });

  it("answers the same for known and unknown addresses, without waiting for the email", async () => {
    const user = await makeUser();
    const known = await requestPasswordReset({ email: user.email }, ip());
    expect(await requestPasswordReset({ email: "nobody@example.test" }, ip())).toEqual(known);
    await queued(1);
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it("still sends the first sign-up email at once and reports when it fails", async () => {
    vi.mocked(sendVerificationEmail).mockRejectedValueOnce(away());
    const result = await registerUser({ email: "elif@example.test", username: "elif", password: "correct-Horse-battery-staple-91", confirmPassword: "correct-Horse-battery-staple-91", acceptTerms: true, acknowledgePrivacy: true }, ip());
    expect(expectOk(result)).toMatchObject({ emailSent: false });
    expect(sendTwoFactorCodeEmail).not.toHaveBeenCalled();
    await queued(0);
  });

  it("sends directly, once, when the queue can't be reached", async () => {
    const user = await makeUser();
    const { Queue } = await import("bullmq");
    vi.spyOn(Queue.prototype, "add").mockRejectedValue(new Error("Command timed out"));
    vi.mocked(sendPasswordResetEmail).mockRejectedValueOnce(away());
    await sendEmailLater("password-reset", { to: user.email!, userId: user.id });
    await sendEmailLater("two-factor-locked", { to: user.email! });
    await vi.waitFor(() => expect(sendTwoFactorLockedEmail).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(logs[2]).toHaveBeenCalledWith("Email password-reset failed", expect.any(EmailNotSentError)));
    expect(sendPasswordResetEmail).toHaveBeenCalledTimes(1);
  });

  it("knows since when an email could have been sent", () => {
    const at = (job: object) => emailWaitingSince({ timestamp: 1_000, attemptsMade: 0, data: {}, ...job } as never);
    expect(at({})).toBe(1_000);
    expect(at({ processedOn: 5_000 })).toBe(1_000);
    expect(at({ processedOn: 5_000, attemptsMade: 2 })).toBe(65_000);
    expect(at({ processedOn: 5_000, data: { heldUntil: 90_000 } })).toBe(90_000);
  });
});
