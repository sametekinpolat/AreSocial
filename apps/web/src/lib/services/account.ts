import { recordOrigin } from "@/lib/services/content-origin";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { isUsernameRetired } from "@/lib/services/retired-usernames";
import { generateVerificationToken, VERIFICATION_TTL_MS } from "@/lib/tokens";
import { sendSignUpAttemptEmail, sendVerificationEmail } from "@/lib/mail";
import { ChooseUsernameSchema, RegisterSchema, SetPasswordSchema } from "@aresocial/shared/validations/auth";
import { fail, invalid, isUniqueViolation, ok, unexpected, type ServiceResult } from "@/lib/services/result";
import {
  checkNetworkRateLimit,
  checkRateLimit,
  registerDailyRateLimit,
  registerRateLimit,
  resendAddressRateLimit,
  resendRateLimit,
  signUpEmailRateLimit,
} from "@/lib/rate-limit";
import { passwordStrengthError } from "@aresocial/shared/password-strength";
import { BETA_CLOSED_MESSAGE, isBetaAllowed, isInvitedEmail } from "@/lib/beta-access";
import { universityAddressHeld } from "@/lib/services/membership";
import { universityEmailDomains } from "@/lib/university";
import { isUniversityEmail, universityEmailMessage } from "@aresocial/shared/university";
import { storeSignupProof } from "@/lib/services/signup-proof";
import { recordSignUpChoices } from "@/lib/services/policy-acceptance";

/**
 * Account lifecycle outside of sign-in itself (sign-in is NextAuth's job).
 * They return `ServiceResult`; the web's auth actions turn that into the
 * shapes the forms read, and `/api/v1` routes into JSON. Limits per network
 * use the caller's IP, which the transport supplies.
 */

export const BCRYPT_ROUNDS = 12;

/** Looks up a sign-in identifier (email or username) for the login form's "verify first" hint. */
export async function findLoginAccount(identifier: string) {
  return prisma.user.findFirst({
    where: { OR: [{ email: identifier }, { username: identifier }] },
    select: { email: true, emailVerified: true },
  });
}

async function sendFreshVerificationEmail(email: string, username: string | null) {
  const token = await generateVerificationToken(email);
  await sendVerificationEmail(token.identifier, token.token, username, VERIFICATION_TTL_MS / 60_000);
}

/** Where a verification email went, and whether sending it worked. */
export type VerificationSent = { email: string; emailSent: boolean };

/** Unverified sign-ups give their email and username back after this long (#213). */
export const UNVERIFIED_ACCOUNT_TTL_DAYS = 7;

/**
 * An account that only a sign-up made and nobody verified: a password, no
 * verified email, no linked OAuth account. It can't sign in, so it holds no
 * content; deleting it frees its email and username.
 */
export const unverifiedSignUp = { emailVerified: null, passwordHash: { not: null }, accounts: { none: {} }, deletedAt: null } as const;

/** Deletes unverified sign-ups older than UNVERIFIED_ACCOUNT_TTL_DAYS. */
export async function deleteStaleUnverifiedAccounts(now = Date.now()): Promise<number> {
  const cutoff = new Date(now - UNVERIFIED_ACCOUNT_TTL_DAYS * 86_400_000);
  const { count } = await prisma.user.deleteMany({ where: { ...unverifiedSignUp, createdAt: { lt: cutoff } } });
  return count;
}

/** Refusals for a crowded network and for one address (#406). Neither depends on whether an account exists. */
const BUSY_NETWORK = "Many people are signing up from this network. Please try again in a few minutes.";
const NETWORK_DAY_FULL = "Too many people signed up from this network today. Try another network, or try again tomorrow.";
const ADDRESS_FULL = "We've had several requests for this email address. Check your spam folder, or try again in an hour.";
const RESEND_TOO_SOON = "Please wait a minute before asking for another email.";

const SIGN_UP_SENT = "Account created. Check your email to verify it.";
const SIGN_UP_NOT_SENT = "Account created but failed to send verification email. Please try logging in and requesting a new one.";

/**
 * Sends the email that ends a sign-up and answers with the real result
 * (#404). A new and an existing address both end here, so their answers are
 * the same, also while email is down (#213).
 */
async function finishSignUp(email: string, send: () => Promise<void>): Promise<ServiceResult<VerificationSent>> {
  try {
    await send();
    return ok(SIGN_UP_SENT, { email, emailSent: true });
  } catch (error) {
    console.error("Sign-up email failed:", error);
    return ok(SIGN_UP_NOT_SENT, { email, emailSent: false });
  }
}

/**
 * Creates a password account and emails a verification link. No session or
 * tokens: the user verifies, then signs in. If the email fails, the account
 * still exists and `emailSent` is false, so the client can offer a resend.
 * An address that already has an account gets `emailSent: false` too when its
 * note fails, or the difference would give the account away.
 *
 * `signupProof` is the value of the web's "same browser" cookie, or the
 * app's stored proof (#306): opening the link in that browser or app signs
 * in too (#155, see signup-proof.ts). Its hash is stored only when an account
 * is created, but the caller hands the proof out on every successful answer,
 * so it reveals nothing either.
 *
 * Emails are never refused as taken (#213), so registration doesn't tell
 * anyone which addresses have accounts:
 * - an address held by a verified account gets the same answer, and its
 *   owner gets a "someone tried to sign up" note instead of a link;
 * - an address held by an unverified sign-up is handed to the new one
 *   (the old one is deleted), so nobody can squat someone else's email.
 *   Finishing either needs the inbox and that sign-up's own password or
 *   proof (#397, see signup-link.ts).
 * Usernames are public, so a taken one is still refused, whatever the email.
 */
export async function registerUser(
  input: Record<string, unknown>,
  ip: string,
  options: { signupProof?: string } = {}
): Promise<ServiceResult<VerificationSent>> {
  if (!(await checkNetworkRateLimit(registerRateLimit, ip)).success) return fail("RATE_LIMITED", BUSY_NETWORK);
  if (!(await checkNetworkRateLimit(registerDailyRateLimit, ip)).success) return fail("RATE_LIMITED", NETWORK_DAY_FULL);

  const validated = RegisterSchema.safeParse(input);
  if (!validated.success) return invalid(validated.error, "Check the details you entered.", "Validation failed: ");
  const { email, username, password, platformUpdateEmails } = validated.data;
  // University addresses only (#274); any other address must be invited.
  // The closed-beta list still filters university addresses after that.
  const domains = universityEmailDomains();
  const university = isUniversityEmail(email, domains);
  if (!university && !isInvitedEmail(email)) return fail("FORBIDDEN", universityEmailMessage(domains));
  if (!isBetaAllowed(email)) return fail("FORBIDDEN", BETA_CLOSED_MESSAGE);
  const weak = passwordStrengthError(password, [username, email]);
  if (weak) return fail("INVALID", weak);

  try {
    await deleteStaleUnverifiedAccounts().catch((error) => console.error("Unverified account cleanup failed:", error));

    // Hashed before any lookup, so every answer takes about as long.
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    // Only an unverified sign-up gives its username back to the same address
    // (#467). Every other taken name gets one answer, whoever holds it.
    const replaced = await prisma.user.findFirst({ where: { email, ...unverifiedSignUp }, select: { id: true } });
    const byUsername = await prisma.user.findUnique({ where: { username }, select: { id: true } });
    if (byUsername && byUsername.id !== replaced?.id) return fail("CONFLICT", "Username already taken");
    if (await isUsernameRetired(username)) return fail("CONFLICT", "Username already taken");

    // From here on an email goes out, whoever the address belongs to.
    if (!(await checkRateLimit(signUpEmailRateLimit, email)).success) return fail("RATE_LIMITED", ADDRESS_FULL);

    const byEmail = await prisma.user.findUnique({ where: { email }, select: { id: true, emailVerified: true } });
    // One university address, one account (#274): one held by another
    // membership, or kept by a deleted account, gets the same answer.
    const held = university && (await universityAddressHeld(email, byEmail && !byEmail.emailVerified ? byEmail.id : undefined));
    if (byEmail?.emailVerified || held) {
      // Awaited like the verification email below, so both answers take
      // about as long.
      return finishSignUp(email, () => sendSignUpAttemptEmail(email));
    }

    const userEmail = await prisma.$transaction(async (tx) => {
      // An unverified sign-up for this address gives way (see above).
      if (byEmail) await tx.user.deleteMany({ where: { id: byEmail.id, ...unverifiedSignUp } });
      const user = await tx.user.create({
        data: { email, username, passwordHash, universityEmail: university ? email : null },
        select: { id: true, email: true },
      });
      await recordOrigin(tx, "SIGN_UP", user.id, user.id);
      await recordSignUpChoices(tx, user.id, { platformUpdateEmails });
      if (options.signupProof) await storeSignupProof(tx, user.email!, options.signupProof);
      return user.email!;
    });

    return finishSignUp(userEmail, () => sendFreshVerificationEmail(userEmail, username));
  } catch (error) {
    // Two sign-ups racing for the same name, or an unverified OAuth account
    // holding the email: the unique index decides.
    if (isUniqueViolation(error)) return fail("CONFLICT", "Username or email already taken");
    return unexpected("registerUser", "An error occurred during registration", error);
  }
}

const RESEND_MESSAGE = "If that account still needs verifying, we'll try to send a new link. If nothing arrives in a few minutes, try again.";

/**
 * Sends a fresh verification link. The answer is the same whether the
 * address is unknown, already verified or waiting, and the email is sent in
 * the background, so neither the reply nor its timing reveals accounts. The
 * limits per address come before the lookup for the same reason.
 */
export async function resendVerificationEmail(input: string, ip: string): Promise<ServiceResult> {
  if (!(await checkNetworkRateLimit(resendRateLimit, ip)).success) return fail("RATE_LIMITED", BUSY_NETWORK);
  // Written like in registerUser, so both count the same address.
  const parsed = RegisterSchema.shape.email.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, "No email provided.");
  const email = parsed.data;
  if (!(await checkRateLimit(resendAddressRateLimit, email)).success) return fail("RATE_LIMITED", RESEND_TOO_SOON);
  if (!(await checkRateLimit(signUpEmailRateLimit, email)).success) return fail("RATE_LIMITED", ADDRESS_FULL);

  const existingUser = await prisma.user.findFirst({ where: { email }, select: { email: true, username: true, emailVerified: true } });
  if (existingUser?.email && !existingUser.emailVerified) {
    // The stored address, not the typed one: capitals may differ, and links and proofs are kept by address.
    void sendFreshVerificationEmail(existingUser.email, existingUser.username).catch((err) => console.error("Resend error:", err));
  }
  return ok(RESEND_MESSAGE);
}

/** Sets the first real password on an account created with a temporary one. */
export async function setInitialPassword(
  userId: string,
  input: { password: unknown; confirm: unknown }
): Promise<ServiceResult> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { mustSetPassword: true, username: true, email: true, name: true },
  });
  if (!user?.mustSetPassword) return fail("FORBIDDEN", "Not allowed.");

  const validated = SetPasswordSchema.safeParse(input);
  if (!validated.success) return invalid(validated.error, "Check your new password.");
  const weak = passwordStrengthError(validated.data.password, [user.username, user.email, user.name]);
  if (weak) return fail("INVALID", weak);

  const passwordHash = await bcrypt.hash(validated.data.password, BCRYPT_ROUNDS);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash, mustSetPassword: false },
  });
  return ok("Password saved.");
}

/**
 * Replaces a username that broke the rules added in #140. Only accounts the
 * migration flagged may call this; everyone else's username can't change.
 */
export async function chooseUsername(
  userId: string,
  input: { username: unknown }
): Promise<ServiceResult<{ username: string }>> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { mustChooseUsername: true } });
  if (!user?.mustChooseUsername) return fail("FORBIDDEN", "Not allowed.");

  const validated = ChooseUsernameSchema.safeParse(input);
  if (!validated.success) return invalid(validated.error, "Choose a valid username.");
  const { username } = validated.data;
  if (await isUsernameRetired(username)) return fail("CONFLICT", "That username is taken.");

  try {
    await prisma.user.update({
      where: { id: userId },
      data: { username, mustChooseUsername: false },
    });
    return ok("Username saved.", { username });
  } catch (error) {
    if (isUniqueViolation(error)) return fail("CONFLICT", "That username is taken.");
    throw error;
  }
}
