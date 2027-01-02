import bcrypt from "bcryptjs";
import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { verifySignUpWithPassword } from "@/lib/services/signup-link";
import { sendSignUpAttemptEmail, sendVerificationEmail } from "@/lib/mail";
import { hashEmailToken } from "@/lib/tokens";
import {
  chooseUsername,
  findLoginAccount,
  deleteStaleUnverifiedAccounts,
  registerUser,
  resendVerificationEmail,
  setInitialPassword,
} from "@/lib/services/account";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { POLICY_VERSIONS } from "@/content/legal";
import { SIGN_UP_AGREEMENTS } from "@aresocial/shared/legal";
import { expectOk, makeUser, AGREED } from "./factories";

const STRONG = "correct-Horse-battery-staple-91";

/** A fresh IP per call, so the per-IP rate limits never interfere here. */
let ipSeq = 0;
const ip = () => `10.0.${Math.floor(ipSeq / 250)}.${(ipSeq++ % 250) + 1}`;

/** The failure message of a result, or `undefined` if it succeeded. */
const errorOf = (result: { ok: true } | { ok: false; error: string }) => (result.ok ? undefined : result.error);

const register = (overrides: Record<string, unknown> = {}) =>
  registerUser({ email: "ada@example.test", username: "ada", password: STRONG, confirmPassword: STRONG, ...AGREED, ...overrides }, ip());

describe("registerUser", () => {
  it("creates an unverified account with a bcrypt hash and emails a verification link", async () => {
    expect(await register()).toMatchObject({ ok: true, data: { email: "ada@example.test", emailSent: true } });

    const user = await prisma.user.findUniqueOrThrow({ where: { email: "ada@example.test" } });
    expect(user).toMatchObject({ username: "ada", emailVerified: null });
    expect(await bcrypt.compare(STRONG, user.passwordHash!)).toBe(true);

    expect(sendVerificationEmail).toHaveBeenCalledWith("ada@example.test", expect.any(String), "ada", 60);
    expect(await prisma.verificationToken.count({ where: { identifier: "ada@example.test" } })).toBe(1);
  });

  it("refuses a sign-up without both policy agreements (#308)", async () => {
    expect(errorOf(await register({ acceptTerms: false }))).toBe(
      `Validation failed: ${SIGN_UP_AGREEMENTS.acceptTerms.missing}`
    );
    expect(errorOf(await register({ acknowledgePrivacy: undefined }))).toBe(
      `Validation failed: ${SIGN_UP_AGREEMENTS.acknowledgePrivacy.missing}`
    );
    expect(await prisma.user.count()).toBe(0);
    expect(await prisma.policyAcceptance.count()).toBe(0);
  });

  it("records the current policy versions and the update-emails choice at sign-up (#308)", async () => {
    expectOk(await register({ platformUpdateEmails: true }));
    // A form posts ticked boxes as "on"; unticked ones are left out.
    expectOk(await register({ email: "bo@example.test", username: "bo", acceptTerms: "on", acknowledgePrivacy: "on" }));

    const ada = await prisma.user.findUniqueOrThrow({ where: { username: "ada" } });
    const acceptances = await prisma.policyAcceptance.findMany({ where: { userId: ada.id }, orderBy: { policy: "asc" } });
    expect(acceptances).toMatchObject([
      { policy: "TERMS", version: POLICY_VERSIONS.terms },
      { policy: "PRIVACY", version: POLICY_VERSIONS.privacy },
    ]);
    expect(await prisma.userPreference.findUnique({ where: { userId: ada.id } })).toMatchObject({ platformUpdateEmails: true });
    expect(await prisma.preferenceChange.findMany({ where: { userId: ada.id } })).toMatchObject([
      { key: "platformUpdateEmails", value: true },
    ]);

    const bo = await prisma.user.findUniqueOrThrow({ where: { username: "bo" } });
    expect(await prisma.policyAcceptance.count({ where: { userId: bo.id } })).toBe(2);
    expect(await prisma.userPreference.findUnique({ where: { userId: bo.id } })).toMatchObject({ platformUpdateEmails: false });
  });

  it("replaces an unverified sign-up's choices along with it (#308)", async () => {
    expectOk(await register({ platformUpdateEmails: true }));
    expectOk(await register({ username: "ada_two" }));

    const user = await prisma.user.findUniqueOrThrow({ where: { email: "ada@example.test" } });
    expect(user.username).toBe("ada_two");
    expect(await prisma.policyAcceptance.count()).toBe(2);
    expect(await prisma.preferenceChange.findMany()).toMatchObject([{ userId: user.id, value: false }]);
  });

  it("refuses taken usernames", async () => {
    await register();
    expect(await register({ email: "other@example.test" })).toMatchObject({ ok: false, error: "Username already taken" });
    expect(await prisma.user.count()).toBe(1);
  });

  it("answers a verified account's email like a new one, and tells its owner instead (#213)", async () => {
    const owner = await makeUser({ email: "owner@example.test" });
    const fresh = expectOk(await register({ email: "nobody@example.test", username: "nobody" }));
    const taken = await register({ email: "owner@example.test", username: "intruder" });

    expect(taken).toEqual({ ok: true, message: expect.any(String), data: { ...fresh, email: "owner@example.test" } });
    expect(taken.ok && taken.message).toBe("Account created. Check your email to verify it.");
    expect(sendSignUpAttemptEmail).toHaveBeenCalledWith("owner@example.test");
    expect(sendVerificationEmail).not.toHaveBeenCalledWith("owner@example.test", expect.anything());
    // The existing account is untouched and no second one was made.
    expect(await prisma.user.findUniqueOrThrow({ where: { email: "owner@example.test" } })).toMatchObject({ id: owner.id });
    expect(await prisma.user.count({ where: { username: "intruder" } })).toBe(0);
  });

  it("answers a new and an existing address the same when email is down (#404)", async () => {
    await makeUser({ email: "owner@example.test" });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(sendVerificationEmail).mockRejectedValueOnce(new Error("Email not sent (ETIMEDOUT)"));
    vi.mocked(sendSignUpAttemptEmail).mockRejectedValueOnce(new Error("Email not sent (ETIMEDOUT)"));
    try {
      const fresh = await register({ email: "nobody@example.test", username: "nobody" });
      const taken = await register({ email: "owner@example.test", username: "intruder" });
      expect(fresh).toEqual({ ok: true, message: expect.stringContaining("failed to send"), data: { email: "nobody@example.test", emailSent: false } });
      expect(taken).toEqual({ ...fresh, data: { email: "owner@example.test", emailSent: false } });
      expect(log).toHaveBeenCalledTimes(2);
    } finally {
      log.mockRestore();
    }
    // The new account is there, so a resend can finish it.
    expect(await prisma.user.count({ where: { email: "nobody@example.test", emailVerified: null } })).toBe(1);
  });

  it("hands an unverified sign-up's email to the next sign-up (#213)", async () => {
    await register({ username: "squatter" });
    const firstToken = vi.mocked(sendVerificationEmail).mock.lastCall![1];

    expect(await register({ username: "real_ada" })).toMatchObject({ ok: true, data: { email: "ada@example.test" } });
    expect(await prisma.user.findUniqueOrThrow({ where: { email: "ada@example.test" } })).toMatchObject({ username: "real_ada" });
    expect(await prisma.user.count({ where: { username: "squatter" } })).toBe(0);
    // The first link no longer works; the new one does.
    expect(await verifySignUpWithPassword(firstToken, STRONG, ip())).toMatchObject({ ok: false });
    expect(await verifySignUpWithPassword(vi.mocked(sendVerificationEmail).mock.lastCall![1], STRONG, ip())).toMatchObject({ ok: true });
  });

  it("lets the same person sign up again before verifying, keeping their username", async () => {
    await register();
    expect(await register()).toMatchObject({ ok: true });
    expect(await prisma.user.count()).toBe(1);
  });

  it("gives a taken username the same answer whatever the email (#467)", async () => {
    const ada = await makeUser({ email: "ada@example.test", username: "ada" });
    const leaving = await makeUser({ email: "leaving@example.test", username: "leaving" });
    await prisma.user.update({ where: { id: leaving.id }, data: { deletedAt: new Date() } });
    const linked = await makeUser({ email: "linked@example.test", username: "linked" });
    await prisma.user.update({ where: { id: linked.id }, data: { emailVerified: null } });
    await prisma.account.create({ data: { userId: linked.id, type: "oauth", provider: "github", providerAccountId: "467" } });

    for (const username of ["ada", "leaving", "linked"]) {
      const own = await register({ email: `${username}@example.test`, username });
      expect(own).toEqual(await register({ email: "stranger@example.test", username }));
      expect(own).toMatchObject({ ok: false, code: "CONFLICT", error: "Username already taken" });
    }
    expect(sendSignUpAttemptEmail).not.toHaveBeenCalled();
    expect((await prisma.user.findUniqueOrThrow({ where: { id: ada.id } })).emailVerified).toBeInstanceOf(Date);
  });

  it("frees the email and username of sign-ups unverified for 7 days (#213)", async () => {
    await register();
    const verified = await makeUser({ email: "kept@example.test" });
    await prisma.user.updateMany({ data: { createdAt: new Date(Date.now() - 8 * 86_400_000) } });

    expect(await deleteStaleUnverifiedAccounts()).toBe(1);
    expect(await prisma.user.findMany({ select: { id: true } })).toEqual([{ id: verified.id }]);
    expect(await register({ email: "other@example.test" })).toMatchObject({ ok: true });
  });

  it("keeps unverified accounts linked to GitHub, and recent sign-ups", async () => {
    await register();
    const oauth = await makeUser({ email: "gh@example.test" });
    await prisma.user.update({ where: { id: oauth.id }, data: { emailVerified: null } });
    await prisma.account.create({
      data: { userId: oauth.id, type: "oauth", provider: "github", providerAccountId: "42" },
    });
    await prisma.user.update({ where: { id: oauth.id }, data: { createdAt: new Date(Date.now() - 30 * 86_400_000) } });

    expect(await deleteStaleUnverifiedAccounts()).toBe(0);
    expect(await prisma.user.count()).toBe(2);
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
  it("verifies the account with the emailed token and the password", async () => {
    await register();
    const token = vi.mocked(sendVerificationEmail).mock.lastCall![1];

    expect(await verifySignUpWithPassword(token, STRONG, ip())).toMatchObject({ ok: true });
    expect((await prisma.user.findUniqueOrThrow({ where: { email: "ada@example.test" } })).emailVerified).toBeInstanceOf(
      Date
    );
    expect(await verifySignUpWithPassword(undefined, STRONG, ip())).toMatchObject({ ok: false });
  });

  it("rejects expired tokens", async () => {
    await register();
    const token = vi.mocked(sendVerificationEmail).mock.lastCall![1];
    await prisma.verificationToken.update({ where: { token: hashEmailToken(token) }, data: { expires: new Date(Date.now() - 1000) } });

    expect(await verifySignUpWithPassword(token, STRONG, ip())).toMatchObject({ ok: false, error: expect.stringMatching(/expired/) });
  });

  it("resends only to unverified accounts, replacing the old token", async () => {
    await register();
    const first = vi.mocked(sendVerificationEmail).mock.lastCall![1];

    expect(await resendVerificationEmail("ada@example.test", ip())).toMatchObject({ ok: true });
    // Sent in the background, so the reply's timing reveals nothing.
    await vi.waitFor(() => expect(sendVerificationEmail).toHaveBeenCalledTimes(2));
    const second = vi.mocked(sendVerificationEmail).mock.lastCall![1];
    expect(second).not.toBe(first);
    // The old link goes only after the new one is sent.
    await vi.waitFor(async () =>
      expect(await prisma.verificationToken.findMany({ select: { token: true } })).toEqual([{ token: hashEmailToken(second) }])
    );
  });

  it("answers the same for unknown, verified and waiting accounts, and only emails the waiting one", async () => {
    await register();
    await verifySignUpWithPassword(vi.mocked(sendVerificationEmail).mock.lastCall![1], STRONG, ip());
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
    expect(sendVerificationEmail).toHaveBeenCalledWith("waiting@example.test", expect.any(String), expect.any(String), 60);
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

describe("stored tokens (#213)", () => {
  it("keeps only a hash of 32 random bytes for sign-up links", async () => {
    await register();
    const token = vi.mocked(sendVerificationEmail).mock.lastCall![1];
    expect(Buffer.from(token, "base64url")).toHaveLength(32);

    const rows = await prisma.verificationToken.findMany();
    expect(rows).toEqual([expect.objectContaining({ identifier: "ada@example.test", token: hashEmailToken(token) })]);
    // The stored value is not a working link.
    expect(await verifySignUpWithPassword(rows[0].token, STRONG, ip())).toMatchObject({ ok: false });
  });

  it("clears expired tokens of any kind when a new one is made", async () => {
    const past = new Date(Date.now() - 1000);
    await prisma.verificationToken.createMany({
      data: [
        { identifier: "old@example.test", token: "a", expires: past },
        { identifier: "email-change:x:y@example.test", token: "b", expires: past },
        { identifier: "live@example.test", token: "c", expires: new Date(Date.now() + 60_000) },
      ],
    });
    await register();
    expect((await prisma.verificationToken.findMany({ select: { identifier: true } })).map((r) => r.identifier).sort()).toEqual([
      "ada@example.test",
      "live@example.test",
    ]);
  });
});
