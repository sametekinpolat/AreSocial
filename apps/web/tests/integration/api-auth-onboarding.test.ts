import bcrypt from "bcryptjs";
import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { sendPasswordResetEmail, sendVerificationEmail } from "@/lib/mail";
import { verifyEmailToken } from "@/lib/services/account";
import { POST as registerRoute } from "@/app/api/v1/auth/register/route";
import { POST as resendRoute } from "@/app/api/v1/auth/resend-verification/route";
import { POST as forgotRoute } from "@/app/api/v1/auth/forgot-password/route";
import { GET as usernameRoute } from "@/app/api/v1/auth/username-available/route";
import { POST as onboardingRoute } from "@/app/api/v1/me/onboarding/route";
import { POST as passwordRoute } from "@/app/api/v1/me/password/route";
import { POST as usernameChoiceRoute } from "@/app/api/v1/me/username/route";
import { GET as meRoute } from "@/app/api/v1/me/route";
import { GET as feedRoute } from "@/app/api/v1/feed/route";
import type {
  MessageResponse,
  OnboardingResponse,
  UsernameAvailability,
  VerificationSentResponse,
} from "@aresocial/shared/api";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import {
  PASSWORD,
  ctx,
  errorCode,
  freshIp,
  json,
  makeAppUser,
  postJson,
  redisAvailable,
  request,
  signInAs,
  tokenFor,
} from "./api-helpers";
import { makeUser } from "./factories";

/**
 * Sign-up, onboarding and password reset over the API (#170). The services
 * are tested in account.test.ts and password-reset tests; these check the
 * routes: auth, status codes, shapes and that nothing reveals accounts.
 */

const STRONG = "correct-Horse-battery-staple-91";
const LONG = STRONG.padEnd(AUTH_LIMITS.provisionedPasswordMin, "!");

const register = (body: Record<string, unknown>, ip?: string) =>
  registerRoute(postJson("/api/v1/auth/register", body, { ip }), ctx());

const signUp = (email: string, username: string) =>
  register({ email, username, password: STRONG, confirmPassword: STRONG });

describe("POST /api/v1/auth/register", () => {
  it("creates an unverified account, emails a link and returns no tokens", async () => {
    const body = await json<VerificationSentResponse>(await signUp("ada@example.test", "ada"), 201);
    expect(body).toEqual({ email: "ada@example.test", emailSent: true });
    expect(JSON.stringify(body)).not.toMatch(/token/i);
    expect(await prisma.user.findUniqueOrThrow({ where: { email: "ada@example.test" } })).toMatchObject({
      username: "ada",
      emailVerified: null,
    });
    expect(sendVerificationEmail).toHaveBeenCalledWith("ada@example.test", expect.any(String));
  });

  it("lets the account sign in only after the email is verified", async () => {
    await json(await signUp("ada@example.test", "ada"), 201);
    const login = (await import("@/app/api/v1/auth/login/route")).POST;
    const attempt = () =>
      login(postJson("/api/v1/auth/login", { identifier: "ada", password: STRONG, deviceName: "Phone", platform: "ios" }));

    expect(await errorCode(await attempt(), 403)).toBe("EMAIL_NOT_VERIFIED");
    await verifyEmailToken(vi.mocked(sendVerificationEmail).mock.lastCall![1]);
    await json(await attempt(), 200);
  });

  it("answers 400 for bad input and 409 for a taken username, but never says an email is taken (#213)", async () => {
    expect(await errorCode(await register({ email: "nope", username: "ada", password: STRONG, confirmPassword: STRONG }), 400)).toBe(
      "INVALID"
    );
    expect(await errorCode(await register({ email: "a@example.test", username: "ada", password: "password123", confirmPassword: "password123" }), 400)).toBe("INVALID");
    const notJson = await registerRoute(request("/api/v1/auth/register", {}, { method: "POST", body: "email=ada" }), ctx());
    expect(await errorCode(notJson, 400)).toBe("INVALID");

    await json(await signUp("ada@example.test", "ada"), 201);
    expect(await errorCode(await signUp("other@example.test", "ADA"), 409)).toBe("CONFLICT");
    // Same email, new username: the unverified sign-up gives way to the new one.
    await json(await signUp("ada@example.test", "other"), 201);
  });
});

describe("POST /api/v1/auth/resend-verification", () => {
  const resend = (email: unknown) => resendRoute(postJson("/api/v1/auth/resend-verification", { email }), ctx());

  it("gives the same answer for unknown, verified and waiting accounts", async () => {
    await makeAppUser({ email: "verified@example.test" });
    await json(await signUp("waiting@example.test", "waiting"), 201);
    vi.mocked(sendVerificationEmail).mockClear();

    const answers = await Promise.all(
      ["ghost@example.test", "verified@example.test", "waiting@example.test"].map(async (email) =>
        json<MessageResponse>(await resend(email), 200)
      )
    );
    expect(new Set(answers.map((a) => a.message)).size).toBe(1);
    await vi.waitFor(() => expect(sendVerificationEmail).toHaveBeenCalledTimes(1));
    expect(sendVerificationEmail).toHaveBeenCalledWith("waiting@example.test", expect.any(String));
  });

  it("answers 400 without an email", async () => {
    expect(await errorCode(await resend(""), 400)).toBe("INVALID");
    expect(await errorCode(await resend(42), 400)).toBe("INVALID");
  });
});

describe("POST /api/v1/auth/forgot-password", () => {
  const forgot = (email: unknown) => forgotRoute(postJson("/api/v1/auth/forgot-password", { email }), ctx());

  it("gives the same answer whether or not the account exists, and emails only real accounts", async () => {
    await makeAppUser({ email: "ada@example.test" });
    const known = await json<MessageResponse>(await forgot("ada@example.test"), 200);
    const unknown = await json<MessageResponse>(await forgot("ghost@example.test"), 200);
    expect(known).toEqual(unknown);
    await vi.waitFor(() => expect(sendPasswordResetEmail).toHaveBeenCalledTimes(1));
    expect(sendPasswordResetEmail).toHaveBeenCalledWith("ada@example.test", expect.any(String), expect.any(Number));
  });

  it("answers 400 for an invalid email", async () => {
    expect(await errorCode(await forgot("not-an-email"), 400)).toBe("INVALID");
  });
});

describe("GET /api/v1/auth/username-available", () => {
  const check = (username?: string) =>
    usernameRoute(request("/api/v1/auth/username-available", { query: username === undefined ? {} : { username } }), ctx());

  it("says available, taken or invalid", async () => {
    await makeUser({ username: "taken" });
    expect(await json<UsernameAvailability>(await check("Fresh_Name"), 200)).toEqual({ status: "available", username: "fresh_name" });
    expect(await json<UsernameAvailability>(await check("TAKEN"), 200)).toEqual({ status: "taken", username: "taken" });
    expect(await json<UsernameAvailability>(await check("admin"), 200)).toMatchObject({ status: "invalid", message: expect.any(String) });
    expect(await json<UsernameAvailability>(await check("no spaces"), 200)).toMatchObject({ status: "invalid" });
  });

  it("answers 400 without a username or with an absurd one", async () => {
    expect(await errorCode(await check(), 400)).toBe("INVALID");
    expect(await errorCode(await check("x".repeat(200)), 400)).toBe("INVALID");
  });
});

/* ── Onboarding (signed in, before onboarding is finished) ─────────────── */

describe("POST /api/v1/me/password", () => {
  const setPassword = (token: string | undefined, body: Record<string, unknown>) =>
    passwordRoute(postJson("/api/v1/me/password", body, { token }), ctx());

  it("sets the first password of an account that must set one, and returns the new flags", async () => {
    const user = await makeAppUser();
    await prisma.user.update({ where: { id: user.id }, data: { mustSetPassword: true } });
    const signedIn = await signInAs(user);
    expect(signedIn.onboarding).toMatchObject({ mustSetPassword: true, complete: false });

    const body = await json<OnboardingResponse>(await setPassword(signedIn.accessToken, { password: LONG, confirm: LONG }), 200);
    expect(body.onboarding).toMatchObject({ mustSetPassword: false, complete: true });
    const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(await bcrypt.compare(LONG, updated.passwordHash!)).toBe(true);
  });

  it("refuses accounts that don't need it, weak passwords and missing tokens", async () => {
    const user = await makeAppUser();
    const token = await tokenFor(user);
    expect(await errorCode(await setPassword(token, { password: LONG, confirm: LONG }), 403)).toBe("FORBIDDEN");
    expect(await bcrypt.compare(PASSWORD, (await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).passwordHash!)).toBe(true);

    await prisma.user.update({ where: { id: user.id }, data: { mustSetPassword: true } });
    expect(await errorCode(await setPassword(token, { password: "short", confirm: "short" }), 400)).toBe("INVALID");
    expect(await errorCode(await setPassword(undefined, { password: LONG, confirm: LONG }), 401)).toBe("UNAUTHORIZED");
  });
});

describe("POST /api/v1/me/username", () => {
  const choose = (token: string | undefined, username: unknown) =>
    usernameChoiceRoute(postJson("/api/v1/me/username", { username }, { token }), ctx());

  it("replaces a flagged username and returns the new flags", async () => {
    const user = await makeAppUser({ username: "Bad Name", mustChooseUsername: true });
    const token = await tokenFor(user);
    // Other routes wait until onboarding is done.
    expect(await errorCode(await feedRoute(request("/api/v1/feed", { token }), ctx()), 403)).toBe("ONBOARDING_REQUIRED");

    const body = await json<OnboardingResponse & { username: string }>(await choose(token, "Good_Name"), 200);
    expect(body).toEqual({ username: "good_name", onboarding: expect.objectContaining({ mustChooseUsername: false, complete: true }) });
  });

  it("refuses unflagged accounts, taken names and missing tokens", async () => {
    await makeUser({ username: "taken" });
    const plain = await makeAppUser();
    expect(await errorCode(await choose(await tokenFor(plain), "new_name"), 403)).toBe("FORBIDDEN");

    const flagged = await makeAppUser({ username: "Bad Name", mustChooseUsername: true });
    const token = await tokenFor(flagged);
    expect(await errorCode(await choose(token, "Taken"), 409)).toBe("CONFLICT");
    expect(await errorCode(await choose(token, "still bad"), 400)).toBe("INVALID");
    expect(await errorCode(await choose(undefined, "new_name"), 401)).toBe("UNAUTHORIZED");
  });
});

describe("POST /api/v1/me/onboarding", () => {
  const onboard = (token: string | undefined, body: Record<string, unknown>) =>
    onboardingRoute(postJson("/api/v1/me/onboarding", body, { token }), ctx());

  it("sets email and username, sends a verification link and ends the session", async () => {
    const user = await makeAppUser();
    const token = await tokenFor(user);
    await prisma.user.update({ where: { id: user.id }, data: { username: null } });

    const body = await json<VerificationSentResponse>(await onboard(token, { email: "new@example.test", username: "newname" }), 200);
    expect(body).toEqual({ email: "new@example.test", emailSent: true });
    expect(await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({
      email: "new@example.test",
      username: "newname",
      emailVerified: null,
    });
    expect(sendVerificationEmail).toHaveBeenCalledWith("new@example.test", expect.any(String));

    // Like the web: verify, then sign in again.
    expect(await prisma.mobileSession.findFirstOrThrow({ where: { userId: user.id } })).toMatchObject({ revokedReason: "LOGOUT" });
    expect(await errorCode(await meRoute(request("/api/v1/me", { token }), ctx()), 401)).toBe("UNAUTHORIZED");
  });

  it("refuses accounts that already have a username, taken details and missing tokens", async () => {
    await makeUser({ username: "taken", email: "taken@example.test" });
    const user = await makeAppUser();
    const token = await tokenFor(user);
    expect(await errorCode(await onboard(token, { email: "new@example.test", username: "newname" }), 403)).toBe("FORBIDDEN");

    await prisma.user.update({ where: { id: user.id }, data: { username: null } });
    expect(await errorCode(await onboard(token, { email: "taken@example.test", username: "free" }), 409)).toBe("CONFLICT");
    expect(await errorCode(await onboard(token, { email: "nope", username: "free" }), 400)).toBe("INVALID");
    expect(await errorCode(await onboard(undefined, { email: "new@example.test", username: "free" }), 401)).toBe("UNAUTHORIZED");
    // Nothing changed, and the session still works.
    expect(await prisma.mobileSession.count({ where: { userId: user.id, revokedAt: null } })).toBe(1);
  });
});

/* ── Rate limits (Redis) ─────────────────────────────────────────────────── */

const hasRedis = await redisAvailable();
if (!hasRedis && process.env.REQUIRE_REDIS) throw new Error("REQUIRE_REDIS is set but Redis is unreachable.");

describe.skipIf(!hasRedis)("sign-up limits over the API (Redis)", () => {
  it("allows 3 registrations per IP per 10 minutes, then answers 429", async () => {
    const ip = freshIp();
    for (let i = 0; i < 3; i++) expect(await errorCode(await register({}, ip), 400)).toBe("INVALID");
    expect(await errorCode(await register({}, ip), 429)).toBe("RATE_LIMITED");
  });

  it("allows one resend per IP per 5 minutes, then answers 429", async () => {
    const ip = freshIp();
    const resend = () => resendRoute(postJson("/api/v1/auth/resend-verification", { email: "ghost@example.test" }, { ip }), ctx());
    await json(await resend(), 200);
    expect(await errorCode(await resend(), 429)).toBe("RATE_LIMITED");
  });
});
