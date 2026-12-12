import bcrypt from "bcryptjs";
import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { sendVerificationEmail } from "@/lib/mail";
import {
  chooseUsername,
  completeOnboarding,
  findLoginAccount,
  registerUser,
  resendVerificationEmail,
  setInitialPassword,
  verifyEmailToken,
} from "@/lib/services/account";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { makeUser } from "./factories";

const STRONG = "correct-Horse-battery-staple-91";

/** A fresh IP per call, so the per-IP rate limits never interfere here. */
let ipSeq = 0;
const ip = () => `10.0.${Math.floor(ipSeq / 250)}.${(ipSeq++ % 250) + 1}`;

/** The failure message of a result, or `undefined` if it succeeded. */
const errorOf = (result: { ok: true } | { ok: false; error: string }) => (result.ok ? undefined : result.error);

const register = (overrides: Record<string, unknown> = {}) =>
  registerUser({ email: "ada@example.test", username: "ada", password: STRONG, confirmPassword: STRONG, ...overrides }, ip());

describe("registerUser", () => {
  it("creates an unverified account with a bcrypt hash and emails a verification link", async () => {
    expect(await register()).toMatchObject({ ok: true, data: { email: "ada@example.test", emailSent: true } });

    const user = await prisma.user.findUniqueOrThrow({ where: { email: "ada@example.test" } });
    expect(user).toMatchObject({ username: "ada", emailVerified: null });
    expect(await bcrypt.compare(STRONG, user.passwordHash!)).toBe(true);

    expect(sendVerificationEmail).toHaveBeenCalledWith("ada@example.test", expect.any(String));
    expect(await prisma.verificationToken.count({ where: { identifier: "ada@example.test" } })).toBe(1);
  });

  it("refuses taken emails and usernames", async () => {
    await register();
    expect(await register({ username: "someone_else" })).toMatchObject({ ok: false, error: "Email already in use" });
    expect(await register({ email: "other@example.test" })).toMatchObject({ ok: false, error: "Username already taken" });
    expect(await prisma.user.count()).toBe(1);
  });

  it("stores usernames lowercase and refuses names that differ only in case (#140)", async () => {
    expect(await register({ username: "Ada" })).toMatchObject({ ok: true });
    expect(await prisma.user.findUniqueOrThrow({ where: { email: "ada@example.test" } })).toMatchObject({ username: "ada" });

    expect(await register({ email: "other@example.test", username: "ADA" })).toMatchObject({ ok: false, error: "Username already taken" });
    expect(await prisma.user.count()).toBe(1);
  });

  it("refuses usernames that break the rules, and reserved names (#140)", async () => {
    for (const username of ["Explorer One!", "ada.k", "ayşe", "a", "admin", "AreSocial"]) {
      expect(errorOf(await register({ username }))).toMatch(/^Validation failed/);
    }
    expect(await prisma.user.count()).toBe(0);
  });

  it("refuses invalid input and guessable passwords", async () => {
    expect(errorOf(await register({ email: "nope" }))).toMatch(/^Validation failed/);
    expect(errorOf(await register({ confirmPassword: "different" }))).toMatch(/Passwords do not match/);

    const short = "x".repeat(AUTH_LIMITS.passwordMin - 1);
    expect(errorOf(await register({ password: short, confirmPassword: short }))).toMatch(/^Validation failed/);

    expect(errorOf(await register({ password: "password123", confirmPassword: "password123" }))).toMatch(
      /too easy to guess/
    );
    // The user's own name makes a password weaker.
    expect(errorOf(await register({ password: "ada.example.test", confirmPassword: "ada.example.test" }))).toMatch(
      /too easy to guess/
    );
    expect(await prisma.user.count()).toBe(0);
  });
});

describe("email verification", () => {
  it("verifies the account with the emailed token, once", async () => {
    await register();
    const token = vi.mocked(sendVerificationEmail).mock.lastCall![1];

    expect(await verifyEmailToken(token)).toEqual({ ok: true });
    expect((await prisma.user.findUniqueOrThrow({ where: { email: "ada@example.test" } })).emailVerified).toBeInstanceOf(
      Date
    );
    expect(await verifyEmailToken(token)).toMatchObject({ ok: false });
    expect(await verifyEmailToken(undefined)).toMatchObject({ ok: false });
  });

  it("rejects expired tokens", async () => {
    await register();
    const token = vi.mocked(sendVerificationEmail).mock.lastCall![1];
    await prisma.verificationToken.update({ where: { token }, data: { expires: new Date(Date.now() - 1000) } });

    expect(await verifyEmailToken(token)).toEqual({ ok: false, error: expect.stringMatching(/expired/) });
  });

  it("resends only to unverified accounts, replacing the old token", async () => {
    await register();
    const first = vi.mocked(sendVerificationEmail).mock.lastCall![1];

    expect(await resendVerificationEmail("ada@example.test", ip())).toMatchObject({ ok: true });
    // Sent in the background, so the reply's timing reveals nothing.
    await vi.waitFor(() => expect(sendVerificationEmail).toHaveBeenCalledTimes(2));
    const second = vi.mocked(sendVerificationEmail).mock.lastCall![1];
    expect(second).not.toBe(first);
    expect(await prisma.verificationToken.findMany({ select: { token: true } })).toEqual([{ token: second }]);
  });

  it("answers the same for unknown, verified and waiting accounts, and only emails the waiting one", async () => {
    await register();
    await verifyEmailToken(vi.mocked(sendVerificationEmail).mock.lastCall![1]);
    await makeUser({ email: "waiting@example.test" }).then((u) =>
      prisma.user.update({ where: { id: u.id }, data: { emailVerified: null } })
    );
    vi.mocked(sendVerificationEmail).mockClear();

    const answers = await Promise.all(
      ["ada@example.test", "ghost@example.test", "waiting@example.test"].map(async (email) => resendVerificationEmail(email, ip()))
    );
    expect(new Set(answers.map((a) => JSON.stringify(a))).size).toBe(1);
    expect(answers[0]).toMatchObject({ ok: true });
    await vi.waitFor(() => expect(sendVerificationEmail).toHaveBeenCalledTimes(1));
    expect(sendVerificationEmail).toHaveBeenCalledWith("waiting@example.test", expect.any(String));
  });
});

describe("findLoginAccount", () => {
  it("finds the account by email or username", async () => {
    const user = await makeUser({ username: "ada", email: "ada@example.test" });
    expect(await findLoginAccount("ada")).toMatchObject({ email: user.email });
    expect(await findLoginAccount("ADA")).toMatchObject({ email: user.email });
    expect(await findLoginAccount("ada@example.test")).toMatchObject({ email: user.email });
    expect(await findLoginAccount("nobody")).toBeNull();
  });
});

describe("completeOnboarding", () => {
  it("sets email and username, and asks to verify again", async () => {
    const user = await makeUser({ username: null });

    expect(await completeOnboarding(user.id, { email: "new@example.test", username: "newname" }, ip())).toMatchObject({
      ok: true,
      data: { email: "new@example.test", emailSent: true },
    });
    expect(await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({
      email: "new@example.test",
      username: "newname",
      emailVerified: null,
    });
    expect(sendVerificationEmail).toHaveBeenCalledWith("new@example.test", expect.any(String));
  });

  it("refuses details another account already uses", async () => {
    await makeUser({ username: "taken", email: "taken@example.test" });
    const user = await makeUser({ username: null });

    expect(await completeOnboarding(user.id, { email: "taken@example.test", username: "free" }, ip())).toMatchObject({ ok: false, error: "Email already in use" });
    expect(await completeOnboarding(user.id, { email: "free@example.test", username: "taken" }, ip())).toMatchObject({ ok: false, error: "Username already taken" });
    expect(await completeOnboarding(user.id, { email: "free@example.test", username: "TAKEN" }, ip())).toMatchObject({ ok: false, error: "Username already taken" });
  });

  it("can't rename an account that already has a username (#140)", async () => {
    const user = await makeUser({ username: "ada" });
    expect(await completeOnboarding(user.id, { email: "new@example.test", username: "newname" }, ip())).toMatchObject({ ok: false, error: "Your account already has a username." });
    expect(await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({ username: "ada" });
  });
});

describe("chooseUsername (#140)", () => {
  it("replaces a flagged username and clears the flag", async () => {
    const user = await makeUser({ username: "Explorer One!", mustChooseUsername: true });

    expect(await chooseUsername(user.id, { username: "Explorer_One" })).toMatchObject({ ok: true, data: { username: "explorer_one" } });
    expect(await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({
      username: "explorer_one",
      mustChooseUsername: false,
    });
    // Once is enough: the flag is gone.
    expect(await chooseUsername(user.id, { username: "another_one" })).toMatchObject({ ok: false, error: "Not allowed." });
  });

  it("only works for flagged accounts", async () => {
    const user = await makeUser({ username: "ada" });
    expect(await chooseUsername(user.id, { username: "grace" })).toMatchObject({ ok: false, error: "Not allowed." });
  });

  it("refuses taken, invalid and reserved names", async () => {
    await makeUser({ username: "taken" });
    const user = await makeUser({ username: "Bad Name", mustChooseUsername: true });

    expect(await chooseUsername(user.id, { username: "Taken" })).toMatchObject({ ok: false, error: "That username is taken." });
    expect(errorOf(await chooseUsername(user.id, { username: "still bad" }))).toBeTruthy();
    expect(await chooseUsername(user.id, { username: "support" })).toMatchObject({ ok: false, error: "That username is reserved" });
    expect(await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({ mustChooseUsername: true });
  });
});

describe("setInitialPassword", () => {
  const longPassword = STRONG.padEnd(AUTH_LIMITS.provisionedPasswordMin, "!");

  it("only works for accounts that must set a password", async () => {
    const user = await makeUser();
    expect(await setInitialPassword(user.id, { password: longPassword, confirm: longPassword })).toMatchObject({ ok: false, error: "Not allowed." });
  });

  it("sets the password and clears the flag", async () => {
    const user = await makeUser();
    await prisma.user.update({ where: { id: user.id }, data: { mustSetPassword: true } });

    const short = "x".repeat(AUTH_LIMITS.provisionedPasswordMin - 1);
    expect(errorOf(await setInitialPassword(user.id, { password: short, confirm: short }))).toBeDefined();
    expect(await setInitialPassword(user.id, { password: longPassword, confirm: longPassword })).toMatchObject({ ok: true });

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(updated.mustSetPassword).toBe(false);
    expect(await bcrypt.compare(longPassword, updated.passwordHash!)).toBe(true);
  });
});
