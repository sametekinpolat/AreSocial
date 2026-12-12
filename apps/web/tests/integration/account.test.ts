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

const register = (overrides: Record<string, unknown> = {}) =>
  registerUser({ email: "ada@example.test", username: "ada", password: STRONG, confirmPassword: STRONG, ...overrides }, ip());

describe("registerUser", () => {
  it("creates an unverified account with a bcrypt hash and emails a verification link", async () => {
    expect(await register()).toEqual({ success: true, emailSent: true, email: "ada@example.test" });

    const user = await prisma.user.findUniqueOrThrow({ where: { email: "ada@example.test" } });
    expect(user).toMatchObject({ username: "ada", emailVerified: null });
    expect(await bcrypt.compare(STRONG, user.passwordHash!)).toBe(true);

    expect(sendVerificationEmail).toHaveBeenCalledWith("ada@example.test", expect.any(String));
    expect(await prisma.verificationToken.count({ where: { identifier: "ada@example.test" } })).toBe(1);
  });

  it("refuses taken emails and usernames", async () => {
    await register();
    expect(await register({ username: "someone_else" })).toEqual({ error: "Email already in use" });
    expect(await register({ email: "other@example.test" })).toEqual({ error: "Username already taken" });
    expect(await prisma.user.count()).toBe(1);
  });

  it("stores usernames lowercase and refuses names that differ only in case (#140)", async () => {
    expect(await register({ username: "Ada" })).toMatchObject({ success: true });
    expect(await prisma.user.findUniqueOrThrow({ where: { email: "ada@example.test" } })).toMatchObject({ username: "ada" });

    expect(await register({ email: "other@example.test", username: "ADA" })).toEqual({ error: "Username already taken" });
    expect(await prisma.user.count()).toBe(1);
  });

  it("refuses usernames that break the rules, and reserved names (#140)", async () => {
    for (const username of ["Explorer One!", "ada.k", "ayşe", "a", "admin", "AreSocial"]) {
      expect((await register({ username })).error).toMatch(/^Validation failed/);
    }
    expect(await prisma.user.count()).toBe(0);
  });

  it("refuses invalid input and guessable passwords", async () => {
    expect((await register({ email: "nope" })).error).toMatch(/^Validation failed/);
    expect((await register({ confirmPassword: "different" })).error).toMatch(/Passwords do not match/);

    const short = "x".repeat(AUTH_LIMITS.passwordMin - 1);
    expect((await register({ password: short, confirmPassword: short })).error).toMatch(/^Validation failed/);

    expect((await register({ password: "password123", confirmPassword: "password123" })).error).toMatch(
      /too easy to guess/
    );
    // The user's own name makes a password weaker.
    expect((await register({ password: "ada.example.test", confirmPassword: "ada.example.test" })).error).toMatch(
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

    expect(await resendVerificationEmail("ada@example.test", ip())).toEqual({ success: true });
    const second = vi.mocked(sendVerificationEmail).mock.lastCall![1];
    expect(second).not.toBe(first);
    expect(await prisma.verificationToken.findMany({ select: { token: true } })).toEqual([{ token: second }]);

    await verifyEmailToken(second);
    expect(await resendVerificationEmail("ada@example.test", ip())).toEqual({ error: "Email is already verified." });
    expect(await resendVerificationEmail("ghost@example.test", ip())).toEqual({ error: "User not found." });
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

    expect(await completeOnboarding(user.id, { email: "new@example.test", username: "newname" }, ip())).toEqual({
      success: true,
      email: "new@example.test",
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

    expect(await completeOnboarding(user.id, { email: "taken@example.test", username: "free" }, ip())).toEqual({
      error: "Email already in use",
    });
    expect(await completeOnboarding(user.id, { email: "free@example.test", username: "taken" }, ip())).toEqual({
      error: "Username already taken",
    });
    expect(await completeOnboarding(user.id, { email: "free@example.test", username: "TAKEN" }, ip())).toEqual({
      error: "Username already taken",
    });
  });

  it("can't rename an account that already has a username (#140)", async () => {
    const user = await makeUser({ username: "ada" });
    expect(await completeOnboarding(user.id, { email: "new@example.test", username: "newname" }, ip())).toEqual({
      error: "Your account already has a username.",
    });
    expect(await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({ username: "ada" });
  });
});

describe("chooseUsername (#140)", () => {
  it("replaces a flagged username and clears the flag", async () => {
    const user = await makeUser({ username: "Explorer One!", mustChooseUsername: true });

    expect(await chooseUsername(user.id, { username: "Explorer_One" })).toEqual({ success: true, username: "explorer_one" });
    expect(await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({
      username: "explorer_one",
      mustChooseUsername: false,
    });
    // Once is enough: the flag is gone.
    expect(await chooseUsername(user.id, { username: "another_one" })).toEqual({ error: "Not allowed." });
  });

  it("only works for flagged accounts", async () => {
    const user = await makeUser({ username: "ada" });
    expect(await chooseUsername(user.id, { username: "grace" })).toEqual({ error: "Not allowed." });
  });

  it("refuses taken, invalid and reserved names", async () => {
    await makeUser({ username: "taken" });
    const user = await makeUser({ username: "Bad Name", mustChooseUsername: true });

    expect(await chooseUsername(user.id, { username: "Taken" })).toEqual({ error: "That username is taken." });
    expect((await chooseUsername(user.id, { username: "still bad" })).error).toBeTruthy();
    expect(await chooseUsername(user.id, { username: "support" })).toEqual({ error: "That username is reserved" });
    expect(await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({ mustChooseUsername: true });
  });
});

describe("setInitialPassword", () => {
  const longPassword = STRONG.padEnd(AUTH_LIMITS.provisionedPasswordMin, "!");

  it("only works for accounts that must set a password", async () => {
    const user = await makeUser();
    expect(await setInitialPassword(user.id, { password: longPassword, confirm: longPassword })).toEqual({
      error: "Not allowed.",
    });
  });

  it("sets the password and clears the flag", async () => {
    const user = await makeUser();
    await prisma.user.update({ where: { id: user.id }, data: { mustSetPassword: true } });

    const short = "x".repeat(AUTH_LIMITS.provisionedPasswordMin - 1);
    expect((await setInitialPassword(user.id, { password: short, confirm: short })).error).toBeDefined();
    expect(await setInitialPassword(user.id, { password: longPassword, confirm: longPassword })).toEqual({
      success: true,
    });

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(updated.mustSetPassword).toBe(false);
    expect(await bcrypt.compare(longPassword, updated.passwordHash!)).toBe(true);
  });
});
