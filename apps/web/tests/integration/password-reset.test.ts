import bcrypt from "bcryptjs";
import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { sendPasswordResetEmail, sendVerificationEmail } from "@/lib/mail";
import { emailRateLimit } from "@/lib/rate-limit";
import { checkSignUpLink, refuseSignUp } from "@/lib/services/signup-link";
import { checkPasswordResetToken, requestPasswordReset, resetPassword } from "@/lib/services/password-reset";
import { confirmEmailChange } from "@/lib/services/settings";
import { checkSessionToken } from "@/lib/services/session-version";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { expectFail, expectOk, makeUser } from "./factories";

const OLD = "old-Password-for-tests-1";
const STRONG = "correct-Horse-battery-staple-91";

/** A fresh IP per call, so the per-IP rate limit never interferes here. */
let ipSeq = 0;
const ip = () => `10.1.${Math.floor(ipSeq / 250)}.${(ipSeq++ % 250) + 1}`;

/** A password user; bcrypt cost 4 keeps the tests fast. */
const makePasswordUser = async (overrides: { email?: string } = {}) =>
  makeUser({ ...overrides, passwordHash: await bcrypt.hash(OLD, 4) });

const request = (email: unknown) => requestPasswordReset({ email }, ip());
/** Token from the last reset mail the service "sent". */
const lastToken = () => vi.mocked(sendPasswordResetEmail).mock.lastCall![1];
const input = (password = STRONG, confirm = password) => ({ password, confirm });

async function passwordOf(userId: string) {
  return (await prisma.user.findUniqueOrThrow({ where: { id: userId } })).passwordHash!;
}

describe("requestPasswordReset", () => {
  it("emails a link and stores only a hash of its token", async () => {
    const user = await makePasswordUser();

    const result = expectOk(await request(user.email));
    expect(result).toBeUndefined();
    expect(sendPasswordResetEmail).toHaveBeenCalledWith(user.email, expect.any(String), AUTH_LIMITS.passwordResetTtlMinutes);

    const token = lastToken();
    const rows = await prisma.verificationToken.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0].token).not.toBe(token);
    expect(rows[0].identifier).toBe(`password-reset:${user.id}`);
  });

  it("gives the same answer for unknown emails and sends nothing", async () => {
    const user = await makePasswordUser();
    const known = await request(user.email);
    vi.mocked(sendPasswordResetEmail).mockClear();

    expect(await request("nobody@example.test")).toEqual(known);
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it("refuses input that isn't an email", async () => {
    expectFail(await request("not-an-email"), "INVALID");
    expectFail(await request(undefined), "INVALID");
  });

  it("matches the address regardless of case", async () => {
    const user = await makePasswordUser({ email: "Mixed.Case@example.test" });
    await request("mixed.case@EXAMPLE.test");
    expect(sendPasswordResetEmail).toHaveBeenCalledWith(user.email, expect.any(String), expect.any(Number));
  });
});

describe("resetPassword", () => {
  it("sets the new password once and clears the link", async () => {
    const user = await makePasswordUser();
    await request(user.email);
    const token = lastToken();

    // Opening the page doesn't use the link up.
    expect(expectOk(await checkPasswordResetToken(token))).toMatchObject({ email: user.email, minLength: AUTH_LIMITS.passwordMin });
    expect(expectOk(await checkPasswordResetToken(token))).toMatchObject({ email: user.email });

    expectOk(await resetPassword(token, input()));
    const hash = await passwordOf(user.id);
    expect(await bcrypt.compare(STRONG, hash)).toBe(true);
    expect(await bcrypt.compare(OLD, hash)).toBe(false);

    expectFail(await resetPassword(token, input("another-Horse-battery-staple-92")), "NOT_FOUND");
    expectFail(await checkPasswordResetToken(token), "NOT_FOUND");
    expect(await prisma.verificationToken.count()).toBe(0);
  });

  it("signs out every session issued before the reset", async () => {
    const user = await makePasswordUser();
    const signIn = async () => (await checkSessionToken({ id: user.id }, { signedIn: true, trigger: "signIn" }))!;
    const before = await signIn();
    // The next request after the recheck interval.
    const later = AUTH_LIMITS.sessionRecheckMinutes * 60_000 + Date.now();
    const recheck = (trigger?: "update") =>
      checkSessionToken({ ...before }, { signedIn: false, trigger, session: {}, now: later });

    await request(user.email);
    const token = lastToken();
    // A refused reset changes nothing.
    expectFail(await resetPassword(token, input("a".repeat(AUTH_LIMITS.passwordMin))), "INVALID");
    expect(await recheck()).not.toBeNull();

    expectOk(await resetPassword(token, input()));
    expect(await recheck()).toBeNull();
    expect(await recheck("update")).toBeNull();

    // Signing in again gives a working session.
    const after = await signIn();
    expect(await checkSessionToken({ ...after }, { signedIn: false, now: later })).toMatchObject({ id: user.id });
  });

  it("only accepts the latest link", async () => {
    const user = await makePasswordUser();
    await request(user.email);
    const first = lastToken();
    // Stand-in for the per-address limit expiring (one email per 5 minutes).
    // Without Redis the limit is skipped and there is nothing to clear.
    await emailRateLimit.delete(`password-reset:${user.id}`).catch(() => {});
    await request(user.email);
    const second = lastToken();
    expect(second).not.toBe(first);

    expectFail(await resetPassword(first, input()), "NOT_FOUND");
    expectOk(await resetPassword(second, input()));
  });

  it("rejects expired links", async () => {
    const user = await makePasswordUser();
    await request(user.email);
    await prisma.verificationToken.updateMany({ data: { expires: new Date(Date.now() - 1000) } });

    expect(await resetPassword(lastToken(), input())).toMatchObject({ ok: false, error: expect.stringMatching(/expired/) });
    expect(await bcrypt.compare(OLD, await passwordOf(user.id))).toBe(true);
  });

  it("refuses weak, mismatched or too-short passwords and keeps the link", async () => {
    const user = await makePasswordUser();
    await request(user.email);
    const token = lastToken();

    expectFail(await resetPassword(token, input("password123")), "INVALID");
    expectFail(await resetPassword(token, input(STRONG, "something-else-entirely")), "INVALID");
    expectFail(await resetPassword(token, input("Ab1!")), "INVALID");

    expectOk(await checkPasswordResetToken(token));
    expect(await bcrypt.compare(OLD, await passwordOf(user.id))).toBe(true);
  });

  it("asks global moderators for the longer minimum", async () => {
    const user = await makePasswordUser();
    await prisma.globalModerator.create({ data: { userId: user.id, permissions: {} } });
    await request(user.email);
    const token = lastToken();

    expect(expectOk(await checkPasswordResetToken(token)).minLength).toBe(AUTH_LIMITS.provisionedPasswordMin);
    const shortButStrong = "Zq7#vLp2!x"; // under 12 characters
    expectFail(await resetPassword(token, input(shortButStrong)), "INVALID");
    expectOk(await resetPassword(token, input()));
  });

  it("clears mustSetPassword and verifies the email", async () => {
    const user = await makePasswordUser();
    await prisma.user.update({ where: { id: user.id }, data: { mustSetPassword: true, emailVerified: null } });
    await request(user.email);

    expectOk(await resetPassword(lastToken(), input()));
    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(after.mustSetPassword).toBe(false);
    expect(after.emailVerified).toBeInstanceOf(Date);
  });

  it("gives accounts that sign in with GitHub a password", async () => {
    const user = await makeUser({ passwordHash: null });
    await request(user.email);

    expectOk(await resetPassword(lastToken(), input()));
    expect(await bcrypt.compare(STRONG, await passwordOf(user.id))).toBe(true);
  });

  it("refuses missing and made-up tokens", async () => {
    expectFail(await checkPasswordResetToken(undefined), "INVALID");
    expectFail(await resetPassword(undefined, input()), "INVALID");
    expectFail(await resetPassword("made-up-token", input()), "NOT_FOUND");
  });
});

describe("token types stay apart", () => {
  it("doesn't accept sign-up or email-change tokens as reset links, or the other way around", async () => {
    const user = await makePasswordUser();
    await prisma.verificationToken.create({
      data: { identifier: user.email!, token: "signup-token", expires: new Date(Date.now() + 60_000) },
    });
    expectFail(await resetPassword("signup-token", input()), "NOT_FOUND");

    await request(user.email);
    const resetToken = lastToken();
    expect(await checkSignUpLink(resetToken)).toMatchObject({ ok: false });
    expect(await refuseSignUp(resetToken)).toMatchObject({ ok: false });
    expectFail(await confirmEmailChange(user.id, resetToken), "NOT_FOUND");
    expect(sendVerificationEmail).not.toHaveBeenCalled();
    expectOk(await checkPasswordResetToken(resetToken));
  });
});
