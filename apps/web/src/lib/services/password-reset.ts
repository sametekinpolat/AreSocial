import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { deleteExpiredTokens, hashEmailToken as hashToken, newEmailToken } from "@/lib/tokens";
import { sendPasswordResetEmail } from "@/lib/mail";
import { passwordStrengthError } from "@aresocial/shared/password-strength";
import { checkRateLimit, emailRateLimit, passwordResetRateLimit } from "@/lib/rate-limit";
import { BCRYPT_ROUNDS } from "@/lib/services/account";
import {
  ADDRESS_CHANGE_CANCELLED,
  cancelPendingLinks,
  lockAccount,
  parseResetIdentifier,
  resetIdentifier,
} from "@/lib/services/account-tokens";
import { clearFailedLogins } from "@/lib/services/login";
import { fail, guard, invalid, ok, type ServiceResult } from "@/lib/services/result";
import { RAISE_SESSION_VERSION } from "@/lib/services/session-version";
import { clearNotMeLinks, endSessionsArgs } from "@/lib/services/sessions";
import { AUTH_LIMITS, ForgotPasswordSchema, ResetPasswordSchema } from "@aresocial/shared/validations/auth";

/**
 * "Forgot your password?" (#36): an emailed link that sets a new password.
 *
 * Reset tokens live in VerificationToken next to sign-up and email-change
 * tokens. Their identifier carries a prefix, and the row stores a SHA-256
 * hash of the token rather than the token itself, so a copy of the database
 * holds no working links. Opening the link only checks it; the token is
 * used up when the new password is saved, because mail scanners open links.
 */

/** The same answer whether or not the address has an account. */
const SENT_MESSAGE = "If an account uses that email, we sent it a link to reset the password.";
const BAD_LINK = "This link is invalid or was already used. Request a new one.";
const EXPIRED_LINK = "This link has expired. Request a new one.";

/**
 * Finds the account for a typed address. Emails are stored as entered, so an
 * exact match wins; otherwise a case-insensitive match is used, but only when
 * it is unambiguous.
 */
async function findAccountByEmail(email: string) {
  const select = { id: true, email: true } as const;
  const exact = await prisma.user.findUnique({ where: { email }, select });
  if (exact) return exact;
  const matches = await prisma.user.findMany({
    where: { email: { equals: email, mode: "insensitive" } },
    select,
    take: 2,
  });
  return matches.length === 1 ? matches[0] : null;
}

/** Emails a reset link. `ip` comes from the transport, for the per-IP limit. */
export async function requestPasswordReset(input: { email: unknown }, ip: string): Promise<ServiceResult> {
  const parsed = ForgotPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Enter a valid email address.");

  const { success: allowed } = await checkRateLimit(passwordResetRateLimit, ip);
  if (!allowed) return fail("RATE_LIMITED", "Too many requests. Please wait a few minutes and try again.");

  const user = await findAccountByEmail(parsed.data.email);
  if (!user?.email) return ok(SENT_MESSAGE);

  // One email per address every few minutes. Saying so would reveal that the
  // account exists, so a limited request gets the usual answer.
  const { success: mailAllowed } = await checkRateLimit(emailRateLimit, `password-reset:${user.id}`);
  if (!mailAllowed) return ok(SENT_MESSAGE);

  return guard("requestPasswordReset", "Couldn't send the email. Please try again.", async () => {
    await sendPasswordResetLink({ id: user.id, email: user.email! });
    return ok(SENT_MESSAGE);
  });
}

/**
 * Stores a fresh reset token (only the latest link works) and emails it.
 * Also used by "This wasn't me" (#266), which skips the per-address limit.
 */
export async function sendPasswordResetLink(user: { id: string; email: string }): Promise<void> {
  const token = newEmailToken();
  await deleteExpiredTokens();
  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier: resetIdentifier(user.id) } }),
    prisma.verificationToken.create({
      data: {
        identifier: resetIdentifier(user.id),
        token: hashToken(token),
        expires: new Date(Date.now() + AUTH_LIMITS.passwordResetTtlMinutes * 60_000),
      },
    }),
  ]);
  // Not awaited: waiting for SMTP would make known addresses answer slower
  // than unknown ones. `deliver` logs its own failures.
  void sendPasswordResetEmail(user.email, token, AUTH_LIMITS.passwordResetTtlMinutes).catch((error) =>
    console.error("sendPasswordResetEmail failed", error)
  );
}

/** The account a reset token belongs to, if the token is current. */
async function findResetTarget(token: string | undefined) {
  if (!token) return fail("INVALID", BAD_LINK);

  const row = await prisma.verificationToken.findUnique({ where: { token: hashToken(token) } });
  const userId = row ? parseResetIdentifier(row.identifier) : null;
  if (!row || !userId) return fail("NOT_FOUND", BAD_LINK);
  if (row.expires.getTime() < Date.now()) {
    await prisma.verificationToken.delete({ where: { token: row.token } }).catch(() => {});
    return fail("INVALID", EXPIRED_LINK);
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, username: true, name: true, emailVerified: true, globalMod: { select: { userId: true } } },
  });
  if (!user) return fail("NOT_FOUND", BAD_LINK);

  // Global moderators need the longer minimum used for provisioned admin accounts.
  const minLength = user.globalMod ? AUTH_LIMITS.provisionedPasswordMin : AUTH_LIMITS.passwordMin;
  return ok("", { user, hash: row.token, minLength });
}

export type PasswordResetLink = { email: string | null; username: string | null; minLength: number };

/** Checks a link when the page opens, without using it up. */
export async function checkPasswordResetToken(token: string | undefined): Promise<ServiceResult<PasswordResetLink>> {
  const target = await findResetTarget(token);
  if (!target.ok) return target;
  const { user, minLength } = target.data;
  return ok("", { email: user.email, username: user.username, minLength });
}

/** Saves the new password and uses up the link. */
export async function resetPassword(
  token: string | undefined,
  input: { password: unknown; confirm: unknown }
): Promise<ServiceResult> {
  const target = await findResetTarget(token);
  if (!target.ok) return target;
  const { user, hash, minLength } = target.data;

  const parsed = ResetPasswordSchema(minLength).safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "Check your new password.");
  const weak = passwordStrengthError(parsed.data.password, [user.username, user.email, user.name]);
  if (weak) return fail("INVALID", weak);

  const passwordHash = await bcrypt.hash(parsed.data.password, BCRYPT_ROUNDS);
  return guard("resetPassword", "Couldn't save your new password. Please try again.", async () => {
    const cancelled = await prisma.$transaction(async (tx) => {
      await lockAccount(tx, user.id);
      // Deleting the row claims it: of two requests with the same link, only one saves.
      const { count } = await tx.verificationToken.deleteMany({ where: { token: hash } });
      if (count !== 1) return null;
      // Nothing emailed before the reset may change the account after it (#395).
      const cancelled = await cancelPendingLinks(tx, user.id);
      // An older "This wasn't me" link would turn the new password off (#396).
      await clearNotMeLinks(tx, user.id);
      await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          mustSetPassword: false,
          // Signs out every session, including any an attacker holds.
          ...RAISE_SESSION_VERSION,
          // Opening a link sent to the address proves the user owns it.
          emailVerified: user.emailVerified ?? new Date(),
        },
      });
      // Mobile sessions too, at once rather than on their next request (#160).
      await tx.mobileSession.updateMany(endSessionsArgs(user.id, "PASSWORD_CHANGED"));
      await tx.webSession.updateMany(endSessionsArgs(user.id, "PASSWORD_CHANGED"));
      return cancelled;
    });
    if (!cancelled) return fail("NOT_FOUND", BAD_LINK);
    // Failures with the old password must not block the new one (#396).
    await clearFailedLogins(user.id);
    const notice = cancelled.addressChange ? ` ${ADDRESS_CHANGE_CANCELLED}` : "";
    return ok(`Your password is changed.${notice} Log in with your new password.`);
  });
}
