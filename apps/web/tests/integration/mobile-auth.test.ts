import bcrypt from "bcryptjs";
import Redis from "ioredis";
import { SignJWT } from "jose";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { GateOptions } from "@/lib/account-gate";
import { prisma } from "@/lib/prisma";
import { sendNewSignInEmail, sendPasswordResetEmail } from "@/lib/mail";
import { hashRefreshToken, signAccessToken } from "@/lib/mobile-auth/tokens";
import {
  authenticateBearer,
  mobileLogin,
  mobileLogout,
  mobileLogoutEverywhere,
  mobileRefresh,
  REFRESH_REUSE_GRACE_MS,
} from "@/lib/services/mobile-auth";
import { requestPasswordReset, resetPassword } from "@/lib/services/password-reset";
import { changePassword } from "@/lib/services/settings";
import type { MobileSignedIn } from "@aresocial/shared/api";
import { signedOutMessage } from "@aresocial/shared/sessions";
import { loginFailureRateLimit, loginRateLimit } from "@/lib/rate-limit";
import { limitTestIp } from "./api-helpers";
import { expectFail, expectOk, makeUser } from "./factories";

/**
 * Mobile sign-in sessions (#160): tokens, rotation, revocation and limits.
 * Routes are thin wrappers around these services.
 */

const PASSWORD = "old-Password-for-tests-1";
const STRONG = "correct-Horse-battery-staple-91";

/** A fresh IP per call, so the per-IP limit only matters where a test wants it. */
let ipSeq = 0;
const ip = () => `10.7.${Math.floor(ipSeq / 250)}.${(ipSeq++ % 250) + 1}`;

const makePasswordUser = async (overrides: Parameters<typeof makeUser>[0] = {}) =>
  makeUser({ ...overrides, passwordHash: await bcrypt.hash(PASSWORD, 4) });

const loginInput = (identifier: string | null, password = PASSWORD) => ({
  identifier,
  password,
  deviceName: "Pixel 8",
  platform: "android",
});

async function signIn(user: { email: string | null }): Promise<MobileSignedIn> {
  const result = await mobileLogin(loginInput(user.email), ip());
  if (!result.ok) expect.fail(`Expected sign-in, got ${result.code}: ${result.error}`);
  if (result.data.status !== "signed_in") expect.fail("Expected sign-in, got a two-factor challenge");
  return result.data;
}

const bearer = (token: string) => new Request("http://localhost/api/v1/me", { headers: { authorization: `Bearer ${token}` } });
const authAs = (token: string, options?: GateOptions) =>
  authenticateBearer(bearer(token), options);

const sessionRow = (id: string) => prisma.mobileSession.findUniqueOrThrow({ where: { id } });
const sessionIdOf = (refreshToken: string) => refreshToken.split(".")[0];

describe("mobileLogin", () => {
  it("signs in, stores only a hash of the refresh token, and emails about the new device", async () => {
    const user = await makePasswordUser();
    const data = await signIn(user);

    expect(data).toMatchObject({
      status: "signed_in",
      user: { id: user.id, username: user.username },
      onboarding: { complete: true, mustSetPassword: false, mustChooseUsername: false, needsUsername: false },
    });
    expect(new Date(data.accessTokenExpiresAt).getTime() - Date.now()).toBeGreaterThan(14 * 60_000);

    const row = await sessionRow(sessionIdOf(data.refreshToken));
    expect(row).toMatchObject({ userId: user.id, deviceName: "Pixel 8", platform: "ANDROID", revokedAt: null });
    expect(row.refreshTokenHash).toBe(hashRefreshToken(data.refreshToken));
    expect(row.refreshTokenHash).not.toContain(data.refreshToken.split(".")[1]);

    expect(sendNewSignInEmail).toHaveBeenCalledWith(
      user.email,
      expect.objectContaining({ label: "Pixel 8 (Android)", kind: "mobile", at: row.createdAt })
    );
  });

  it("signs in by username too, in any case", async () => {
    const user = await makePasswordUser();
    expectOk(await mobileLogin(loginInput(user.username!.toUpperCase()), ip()));
  });

  it("gives the same answer for a wrong password and an unknown account", async () => {
    const user = await makePasswordUser();
    const wrong = await mobileLogin(loginInput(user.email, "not-the-password"), ip());
    const unknown = await mobileLogin(loginInput("nobody-here@example.test"), ip());
    expect(wrong).toEqual(unknown);
    expectFail(wrong, "UNAUTHORIZED");
  });

  it("refuses accounts without a password", async () => {
    const user = await makeUser();
    expectFail(await mobileLogin(loginInput(user.email), ip()), "UNAUTHORIZED");
  });

  it("refuses an unverified email once the password is right, without starting a session", async () => {
    const user = await makePasswordUser();
    await prisma.user.update({ where: { id: user.id }, data: { emailVerified: null } });

    expectFail(await mobileLogin(loginInput(user.email), ip()), "EMAIL_NOT_VERIFIED");
    expect(await prisma.mobileSession.count()).toBe(0);
    expect(sendNewSignInEmail).not.toHaveBeenCalled();
  });

  it("checks the body", async () => {
    expectFail(await mobileLogin(undefined, ip()), "INVALID");
    expectFail(await mobileLogin({ ...loginInput("a@b.test"), platform: "windows" }, ip()), "INVALID");
    expectFail(await mobileLogin({ ...loginInput("a@b.test"), deviceName: "\u0000​ " }, ip()), "INVALID");
    expectFail(await mobileLogin({ ...loginInput("a@b.test"), deviceName: "x".repeat(65) }, ip()), "INVALID");
  });

  it("strips invisible characters from the device name", async () => {
    const user = await makePasswordUser();
    const data = expectOk(await mobileLogin({ ...loginInput(user.email), deviceName: " Maya​'s\nPhone " }, ip())) as MobileSignedIn;
    expect((await sessionRow(sessionIdOf(data.refreshToken))).deviceName).toBe("Maya's Phone");
  });

  it("reports onboarding that isn't finished, and the API refuses until it is", async () => {
    const user = await makePasswordUser();
    await prisma.user.update({ where: { id: user.id }, data: { mustSetPassword: true } });
    const data = await signIn(user);
    expect(data.onboarding).toMatchObject({ mustSetPassword: true, needsUsername: false, complete: false });

    expectFail(await authAs(data.accessToken), "ONBOARDING_REQUIRED");
    expect(expectOk(await authAs(data.accessToken, { allowIncompleteOnboarding: true })).userId).toBe(user.id);
  });

  it("tells an account waiting for deletion that first, also before onboarding is finished (#469)", async () => {
    const user = await makePasswordUser();
    await prisma.user.update({ where: { id: user.id }, data: { mustChooseUsername: true, deletionScheduledAt: new Date(Date.now() + 86_400_000) } });
    const { accessToken } = await signIn(user);

    expectFail(await authAs(accessToken), "ACCOUNT_DELETION_PENDING");
    expectFail(await authAs(accessToken, { allowIncompleteOnboarding: true }), "ACCOUNT_DELETION_PENDING");
    expect(expectOk(await authAs(accessToken, { allowPendingDeletion: true })).userId).toBe(user.id);
  });

  it("reports forced password and username changes", async () => {
    const user = await makePasswordUser();
    await prisma.user.update({ where: { id: user.id }, data: { mustSetPassword: true, mustChooseUsername: true } });
    const data = await signIn(user);
    expect(data.onboarding).toEqual({
      mustSetPassword: true,
      mustChooseUsername: true,
      needsUsername: false,
      complete: false,
    });
  });
});

describe("authenticateBearer", () => {
  it("accepts a valid access token", async () => {
    const user = await makePasswordUser();
    const data = await signIn(user);
    expect(expectOk(await authAs(data.accessToken))).toEqual({
      userId: user.id,
      sessionId: sessionIdOf(data.refreshToken),
      onboarding: expect.objectContaining({ complete: true }),
    });
  });

  it("needs an Authorization: Bearer header and never reads cookies", async () => {
    const data = await signIn(await makePasswordUser());
    expectFail(await authenticateBearer(new Request("http://localhost/")), "UNAUTHORIZED");
    expectFail(
      await authenticateBearer(new Request("http://localhost/", { headers: { cookie: `token=${data.accessToken}` } })),
      "UNAUTHORIZED",
    );
    expectFail(
      await authenticateBearer(new Request("http://localhost/", { headers: { authorization: `Basic ${data.accessToken}` } })),
      "UNAUTHORIZED",
    );
  });

  it("refuses an expired token", async () => {
    const user = await makePasswordUser();
    const data = await signIn(user);
    const sessionId = sessionIdOf(data.refreshToken);
    const old = await signAccessToken({ userId: user.id, sessionId, sessionVersion: 0 }, new Date(Date.now() - 16 * 60_000));
    expectFail(await authAs(old.token), "UNAUTHORIZED");
  });

  it("refuses tampered tokens, wrong keys, other audiences and the web secret", async () => {
    const user = await makePasswordUser();
    const data = await signIn(user);
    const sid = sessionIdOf(data.refreshToken);
    const sign = (secret: string, kid: string, audience = "mobile") =>
      new SignJWT({ sid, sv: 0 })
        .setProtectedHeader({ alg: "HS256", kid })
        .setSubject(user.id)
        .setIssuer("aresocial")
        .setAudience(audience)
        .setIssuedAt()
        .setExpirationTime("15m")
        .sign(new TextEncoder().encode(secret));

    const [head, body, signature] = data.accessToken.split(".");
    const otherUser = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, "base64url").toString()), sub: "x" })).toString("base64url");
    expectFail(await authAs(`${head}.${otherUser}.${signature}`), "UNAUTHORIZED");

    expectFail(await authAs(await sign(process.env.AUTH_SECRET!, "test-current")), "UNAUTHORIZED");
    expectFail(await authAs(await sign("an-attacker-chosen-secret-0123456789abcdef", "test-current")), "UNAUTHORIZED");
    expectFail(await authAs(await sign("integration-current-key-0123456789abcdef", "unknown-kid")), "UNAUTHORIZED");
    expectFail(await authAs(await sign("integration-current-key-0123456789abcdef", "test-current", "web")), "UNAUTHORIZED");

    // Sanity check: the same claims with the real key and audience pass.
    expectOk(await authAs(await sign("integration-current-key-0123456789abcdef", "test-current")));
  });

  it("still accepts tokens signed with an older key during rotation", async () => {
    const user = await makePasswordUser();
    const data = await signIn(user);
    const token = await new SignJWT({ sid: sessionIdOf(data.refreshToken), sv: 0 })
      .setProtectedHeader({ alg: "HS256", kid: "test-old" })
      .setSubject(user.id)
      .setIssuer("aresocial")
      .setAudience("mobile")
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode("integration-old-key-0123456789abcdef0"));
    expectOk(await authAs(token));
  });

  it("refuses a token whose session belongs to someone else", async () => {
    const owner = await signIn(await makePasswordUser());
    const other = await makePasswordUser();
    const forged = await signAccessToken({ userId: other.id, sessionId: sessionIdOf(owner.refreshToken), sessionVersion: 0 });
    expectFail(await authAs(forged.token), "UNAUTHORIZED");
  });
});

describe("mobileRefresh", () => {
  it("swaps the refresh token for new tokens and records the use", async () => {
    const user = await makePasswordUser();
    const first = await signIn(user);
    const before = await sessionRow(sessionIdOf(first.refreshToken));

    const next = expectOk(await mobileRefresh({ refreshToken: first.refreshToken }, "10.9.9.9"));
    expect(next.refreshToken).not.toBe(first.refreshToken);
    expect(sessionIdOf(next.refreshToken)).toBe(sessionIdOf(first.refreshToken));
    expectOk(await authAs(next.accessToken));

    const after = await sessionRow(sessionIdOf(first.refreshToken));
    expect(after.refreshTokenHash).toBe(hashRefreshToken(next.refreshToken));
    expect(after.lastIp).toBe("10.9.9.9");
    expect(after.signInIp).toBe(before.signInIp);
    expect(after.lastUsedAt.getTime()).toBeGreaterThanOrEqual(before.lastUsedAt.getTime());
  });

  it("ends the session when an older refresh token is used again", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const first = await signIn(await makePasswordUser());
    const second = expectOk(await mobileRefresh({ refreshToken: first.refreshToken }, ip()));
    const next = expectOk(await mobileRefresh({ refreshToken: second.refreshToken }, ip()));

    // Two rotations old: not a lost reply, so it's treated as theft.
    expectFail(await mobileRefresh({ refreshToken: first.refreshToken }, ip()), "UNAUTHORIZED");
    const row = await sessionRow(sessionIdOf(first.refreshToken));
    expect(row.revokedReason).toBe("TOKEN_REUSE");

    // The thief's copy and the app's copy are both dead now.
    expectFail(await mobileRefresh({ refreshToken: next.refreshToken }, ip()), "UNAUTHORIZED");
    expectFail(await authAs(next.accessToken), "UNAUTHORIZED");

    // Logged with ids, never with the token.
    const logged = warn.mock.calls.flat().join(" ");
    expect(logged).toContain(row.id);
    expect(logged).not.toContain(first.refreshToken.split(".")[1]);
    expect(logged).not.toContain(next.refreshToken.split(".")[1]);
  });

  describe("a lost refresh reply (#208)", () => {
    it("accepts the token just replaced, so the app stays signed in", async () => {
      vi.spyOn(console, "info").mockImplementation(() => {});
      const first = await signIn(await makePasswordUser());
      // The server rotates, but the reply never reaches the app.
      expectOk(await mobileRefresh({ refreshToken: first.refreshToken }, ip()));

      const retry = expectOk(await mobileRefresh({ refreshToken: first.refreshToken }, ip()));
      expectOk(await authAs(retry.accessToken));
      const row = await sessionRow(sessionIdOf(first.refreshToken));
      expect(row.revokedAt).toBeNull();
      expect(row.refreshTokenHash).toBe(hashRefreshToken(retry.refreshToken));

      // The chain goes on as normal from the retry's token.
      expectOk(await mobileRefresh({ refreshToken: retry.refreshToken }, ip()));
    });

    it("accepts it only once", async () => {
      vi.spyOn(console, "info").mockImplementation(() => {});
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const first = await signIn(await makePasswordUser());
      expectOk(await mobileRefresh({ refreshToken: first.refreshToken }, ip()));
      expectOk(await mobileRefresh({ refreshToken: first.refreshToken }, ip()));

      expectFail(await mobileRefresh({ refreshToken: first.refreshToken }, ip()), "UNAUTHORIZED");
      expect((await sessionRow(sessionIdOf(first.refreshToken))).revokedReason).toBe("TOKEN_REUSE");
    });

    it("accepts it only within the grace window", async () => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const first = await signIn(await makePasswordUser());
      expectOk(await mobileRefresh({ refreshToken: first.refreshToken }, ip()));
      const id = sessionIdOf(first.refreshToken);
      await prisma.mobileSession.update({
        where: { id },
        data: { rotatedAt: new Date(Date.now() - REFRESH_REUSE_GRACE_MS - 60_000) },
      });

      expectFail(await mobileRefresh({ refreshToken: first.refreshToken }, ip()), "UNAUTHORIZED");
      expect((await sessionRow(id)).revokedReason).toBe("TOKEN_REUSE");
    });

    it("still catches a thief: whoever comes second ends the session", async () => {
      vi.spyOn(console, "info").mockImplementation(() => {});
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const stolen = await signIn(await makePasswordUser());
      // The app refreshes normally; then the thief uses the stolen copy.
      const app = expectOk(await mobileRefresh({ refreshToken: stolen.refreshToken }, ip()));
      const thief = expectOk(await mobileRefresh({ refreshToken: stolen.refreshToken }, ip()));

      // The app's next refresh no longer matches: the session ends for both.
      expectFail(await mobileRefresh({ refreshToken: app.refreshToken }, ip()), "UNAUTHORIZED");
      expect((await sessionRow(sessionIdOf(stolen.refreshToken))).revokedReason).toBe("TOKEN_REUSE");
      expectFail(await mobileRefresh({ refreshToken: thief.refreshToken }, ip()), "UNAUTHORIZED");
      expectFail(await authAs(thief.accessToken), "UNAUTHORIZED");
    });

    it("doesn't outlive a password change", async () => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const user = await makePasswordUser();
      const first = await signIn(user);
      expectOk(await mobileRefresh({ refreshToken: first.refreshToken }, ip()));
      await prisma.user.update({ where: { id: user.id }, data: { sessionVersion: { increment: 1 } } });

      expectFail(await mobileRefresh({ refreshToken: first.refreshToken }, ip()), "UNAUTHORIZED");
      expect((await sessionRow(sessionIdOf(first.refreshToken))).revokedReason).toBe("PASSWORD_CHANGED");
    });
  });

  it("leaves at most one working token when two refreshes with the same token race", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const first = await signIn(await makePasswordUser());
    const results = await Promise.all([
      mobileRefresh({ refreshToken: first.refreshToken }, ip()),
      mobileRefresh({ refreshToken: first.refreshToken }, ip()),
    ]);
    const row = await sessionRow(sessionIdOf(first.refreshToken));
    const live = results.filter((r) => r.ok && hashRefreshToken(r.data.refreshToken) === row.refreshTokenHash);
    // Either the second was taken as a lost-reply retry (one live token) or as reuse (session ended).
    expect(live.length).toBe(row.revokedAt ? 0 : 1);
  });

  it("refuses junk and unknown tokens", async () => {
    for (const refreshToken of [undefined, "", "abc", "not-a-uuid.secret", `${crypto.randomUUID()}.${"a".repeat(43)}`]) {
      expectFail(await mobileRefresh({ refreshToken }, ip()), "UNAUTHORIZED");
    }
  });
});

describe("ending sessions", () => {
  it("logout ends this device only", async () => {
    const user = await makePasswordUser();
    const phone = await signIn(user);
    const tablet = await signIn(user);

    expectOk(await mobileLogout({ refreshToken: phone.refreshToken }));
    expect((await sessionRow(sessionIdOf(phone.refreshToken))).revokedReason).toBe("LOGOUT");
    expectFail(await authAs(phone.accessToken), "UNAUTHORIZED");
    expectFail(await mobileRefresh({ refreshToken: phone.refreshToken }, ip()), "UNAUTHORIZED");
    expectOk(await authAs(tablet.accessToken));
  });

  it("logout succeeds for junk without saying anything about it", async () => {
    expectOk(await mobileLogout({ refreshToken: "junk" }));
    expectOk(await mobileLogout(undefined));
  });

  it("log out everywhere ends every mobile session and raises sessionVersion", async () => {
    const user = await makePasswordUser();
    const phone = await signIn(user);
    const tablet = await signIn(user);

    expectOk(await mobileLogoutEverywhere(user.id));
    expectFail(await authAs(phone.accessToken), "UNAUTHORIZED");
    expectFail(await authAs(tablet.accessToken), "UNAUTHORIZED");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).sessionVersion).toBe(1);
    expect(await prisma.mobileSession.count({ where: { userId: user.id, revokedReason: "LOGOUT_ALL" } })).toBe(2);
  });

  it("changing the password ends mobile sessions at once", async () => {
    const user = await makePasswordUser();
    const data = await signIn(user);

    expectOk(await changePassword(user.id, { currentPassword: PASSWORD, password: STRONG, confirm: STRONG }));
    expect((await sessionRow(sessionIdOf(data.refreshToken))).revokedReason).toBe("PASSWORD_CHANGED");
    expectFail(await authAs(data.accessToken), "UNAUTHORIZED");
    const refused = await mobileRefresh({ refreshToken: data.refreshToken }, ip());
    expectFail(refused, "UNAUTHORIZED");
    // The app shows why on its login screen (#303).
    expect(refused).toMatchObject({ error: signedOutMessage("password_changed") });
  });

  it("says when the session was signed out from another device, and nothing more otherwise (#303)", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const user = await makePasswordUser();
    const revoked = await signIn(user);
    await prisma.mobileSession.update({
      where: { id: sessionIdOf(revoked.refreshToken) },
      data: { revokedAt: new Date(), revokedReason: "REVOKED" },
    });
    expect(await mobileRefresh({ refreshToken: revoked.refreshToken }, ip())).toMatchObject({
      ok: false,
      error: signedOutMessage("signed_out_elsewhere"),
    });

    const loggedOut = await signIn(user);
    await prisma.mobileSession.update({
      where: { id: sessionIdOf(loggedOut.refreshToken) },
      data: { revokedAt: new Date(), revokedReason: "LOGOUT" },
    });
    expect(await mobileRefresh({ refreshToken: loggedOut.refreshToken }, ip())).toMatchObject({
      ok: false,
      error: signedOutMessage(),
    });
  });

  it("resetting the password ends mobile sessions at once", async () => {
    const user = await makePasswordUser();
    const data = await signIn(user);

    expectOk(await requestPasswordReset({ email: user.email }, ip()));
    const token = vi.mocked(sendPasswordResetEmail).mock.lastCall![1];
    expectOk(await resetPassword(token, { password: STRONG, confirm: STRONG }));

    expect((await sessionRow(sessionIdOf(data.refreshToken))).revokedReason).toBe("PASSWORD_CHANGED");
    expectFail(await authAs(data.accessToken), "UNAUTHORIZED");
  });

  it("any other sessionVersion raise ends the session on its next request", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const user = await makePasswordUser();
    const data = await signIn(user);
    await prisma.user.update({ where: { id: user.id }, data: { sessionVersion: { increment: 1 } } });

    expectFail(await authAs(data.accessToken), "UNAUTHORIZED");
    expect((await sessionRow(sessionIdOf(data.refreshToken))).revokedReason).toBe("PASSWORD_CHANGED");
  });

  it("deleting the account ends its sessions", async () => {
    const user = await makePasswordUser();
    const data = await signIn(user);
    await prisma.user.delete({ where: { id: user.id } });
    expectFail(await authAs(data.accessToken), "UNAUTHORIZED");
    expectFail(await mobileRefresh({ refreshToken: data.refreshToken }, ip()), "UNAUTHORIZED");
  });
});

describe("key setup", () => {
  const keys = process.env.MOBILE_JWT_KEYS;
  afterEach(() => {
    process.env.MOBILE_JWT_KEYS = keys;
  });

  it("answers 500 without leaking details when keys are missing, and starts no session", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const user = await makePasswordUser();
    delete process.env.MOBILE_JWT_KEYS;

    const result = await mobileLogin(loginInput(user.email), ip());
    expect(result).toEqual({ ok: false, code: "INTERNAL", error: "Mobile sign-in is not available right now." });
    expect(await prisma.mobileSession.count()).toBe(0);
    expect(error).toHaveBeenCalledWith(expect.stringContaining("MOBILE_JWT_KEYS is not set"));
  });

  it("refuses keys that reuse AUTH_SECRET", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const user = await makePasswordUser();
    const authSecret = process.env.AUTH_SECRET;
    process.env.AUTH_SECRET = "a-web-secret-that-is-long-enough-0123456789";
    process.env.MOBILE_JWT_KEYS = `k1:${process.env.AUTH_SECRET}`;
    try {
      expectFail(await mobileLogin(loginInput(user.email), ip()), "INTERNAL");
      expect(error).toHaveBeenCalledWith(expect.stringContaining("must not reuse AUTH_SECRET"));
    } finally {
      process.env.AUTH_SECRET = authSecret;
    }
  });
});

/* ── Rate limits (Redis) ─────────────────────────────────────────────────── */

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

describe.skipIf(!hasRedis)("sign-in limits (Redis)", () => {
  const people = (count: number) => Promise.all(Array.from({ length: count }, () => makePasswordUser()));

  it("lets 100 people log in from one network at the same moment (#406)", async () => {
    const sameIp = limitTestIp();
    const users = await people(100);
    const results = await Promise.all(users.map((user) => mobileLogin(loginInput(user.email), sameIp)));
    expect(results.filter((result) => !result.ok)).toEqual([]);
  });

  it("allows 120 attempts per network per minute, right or wrong (#406)", async () => {
    const sameIp = limitTestIp();
    const [one, two] = await people(2);
    await loginRateLimit.penalty(sameIp, 119);
    expectOk(await mobileLogin(loginInput(one.email), sameIp));
    expectFail(await mobileLogin(loginInput(two.email), sameIp), "RATE_LIMITED");
    expectOk(await mobileLogin(loginInput(two.email), limitTestIp()));
  });

  it("refuses a network after 50 wrong passwords, and a login in between doesn't reset that (#406)", async () => {
    const sameIp = limitTestIp();
    const users = await people(7);
    for (const user of users.slice(0, 5)) {
      for (let i = 0; i < 9; i++) expectFail(await mobileLogin(loginInput(user.email, "wrong"), sameIp), "UNAUTHORIZED");
      expectOk(await mobileLogin(loginInput(user.email), sameIp));
    }
    const [, , , , , last, other] = users;
    for (let i = 0; i < 5; i++) expectFail(await mobileLogin(loginInput(last.email, "wrong"), sameIp), "UNAUTHORIZED");

    // A right password gets the same answer as a wrong one, for real and made-up accounts.
    const refused = await mobileLogin(loginInput(other.email), sameIp);
    expectFail(refused, "RATE_LIMITED");
    expect(await mobileLogin(loginInput(other.email, "wrong"), sameIp)).toEqual(refused);
    expect(await mobileLogin(loginInput("ghost@example.test"), sameIp)).toEqual(refused);
    expectOk(await mobileLogin(loginInput(other.email), limitTestIp()));
  });

  it("answers no more guesses when they come at the same moment (#406)", async () => {
    const sameIp = limitTestIp();
    const users = await people(20);
    await loginFailureRateLimit.penalty(sameIp, 45);
    const results = await Promise.all(users.map((user) => mobileLogin(loginInput(user.email, "wrong"), sameIp)));
    const answered = results.filter((result) => !result.ok && result.code === "UNAUTHORIZED");
    expect(answered).toHaveLength(5);
    for (const result of results.filter((result) => !answered.includes(result))) expectFail(result, "RATE_LIMITED");
  });

  it("allows 20 logins per account per 10 minutes, each of which sends an email (#406)", async () => {
    const user = await makePasswordUser();
    for (let i = 0; i < 20; i++) expectOk(await mobileLogin(loginInput(user.email), ip()));
    expectFail(await mobileLogin(loginInput(user.username), ip()), "RATE_LIMITED");
    // Only someone with the right password hears about it.
    expectFail(await mobileLogin(loginInput(user.email, "wrong"), ip()), "UNAUTHORIZED");
  });

  it("locks an account after 10 failures from any IPs, even with the right password", async () => {
    const user = await makePasswordUser();
    for (let i = 0; i < 10; i++) expectFail(await mobileLogin(loginInput(user.email, "wrong"), ip()), "UNAUTHORIZED");
    expectFail(await mobileLogin(loginInput(user.email), ip()), "RATE_LIMITED");
    // By username too: the limit is per account, not per identifier.
    expectFail(await mobileLogin(loginInput(user.username), ip()), "RATE_LIMITED");
  });

  it("limits unknown accounts the same way, so the limit reveals nothing", async () => {
    const ghost = `ghost-${crypto.randomUUID()}@example.test`;
    for (let i = 0; i < 10; i++) expectFail(await mobileLogin(loginInput(ghost), ip()), "UNAUTHORIZED");
    expectFail(await mobileLogin(loginInput(ghost), ip()), "RATE_LIMITED");
  });

  it("forgets earlier failures after a successful sign-in", async () => {
    const user = await makePasswordUser();
    for (let i = 0; i < 9; i++) expectFail(await mobileLogin(loginInput(user.email, "wrong"), ip()), "UNAUTHORIZED");
    expectOk(await mobileLogin(loginInput(user.email), ip()));
    for (let i = 0; i < 9; i++) expectFail(await mobileLogin(loginInput(user.email, "wrong"), ip()), "UNAUTHORIZED");
    expectOk(await mobileLogin(loginInput(user.email), ip()));
  });
});
