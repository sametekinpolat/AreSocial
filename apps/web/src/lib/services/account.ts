import { recordOrigin } from "@/lib/services/content-origin";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { isUsernameRetired } from "@/lib/services/retired-usernames";
import { generateVerificationToken, hashEmailToken } from "@/lib/tokens";
import { sendSignUpAttemptEmail, sendVerificationEmail } from "@/lib/mail";
import { ChooseUsernameSchema, OnboardingSchema, RegisterSchema, SetPasswordSchema } from "@aresocial/shared/validations/auth";
import { fail, invalid, isUniqueViolation, ok, type ServiceResult } from "@/lib/services/result";
import { checkRateLimit, emailRateLimit, registerRateLimit } from "@/lib/rate-limit";
import { passwordStrengthError } from "@aresocial/shared/password-strength";
import { BETA_CLOSED_MESSAGE, isBetaAllowed } from "@/lib/beta-access";
import { hasSignupProof, storeSignupProof } from "@/lib/services/signup-proof";

/**
 * Account lifecycle outside of sign-in itself (sign-in is NextAuth's job).
 * They return `ServiceResult`; the web's auth actions turn that into the
 * shapes the forms read, and `/api/v1` routes into JSON. Rate limits are keyed by the caller's IP, which the transport supplies.
 */

export const BCRYPT_ROUNDS = 12;

/**
 * True if `existing` (from a lookup by username) holds `username`. Usernames
 * are citext, so the lookup ignores case and this comparison must too.
 */
const sameUsername = (existing: string | null, username: string) =>
  existing !== null && existing.toLowerCase() === username.toLowerCase();

/** Looks up a sign-in identifier (email or username) for the login form's "verify first" hint. */
export async function findLoginAccount(identifier: string) {
  return prisma.user.findFirst({
    where: { OR: [{ email: identifier }, { username: identifier }] },
    select: { email: true, emailVerified: true },
  });
}

async function sendFreshVerificationEmail(email: string) {
  const token = await generateVerificationToken(email);
  await sendVerificationEmail(token.identifier, token.token);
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
const unverifiedSignUp = { emailVerified: null, passwordHash: { not: null }, accounts: { none: {} }, deletedAt: null } as const;

/** Deletes unverified sign-ups older than UNVERIFIED_ACCOUNT_TTL_DAYS. */
export async function deleteStaleUnverifiedAccounts(now = Date.now()): Promise<number> {
  const cutoff = new Date(now - UNVERIFIED_ACCOUNT_TTL_DAYS * 86_400_000);
  const { count } = await prisma.user.deleteMany({ where: { ...unverifiedSignUp, createdAt: { lt: cutoff } } });
  return count;
}

const SIGN_UP_SENT = "Account created. Check your email to verify it.";

/**
 * Creates a password account and emails a verification link. No session or
 * tokens: the user verifies, then signs in. If the email fails, the account
 * still exists and `emailSent` is false, so the client can offer a resend.
 *
 * `signupProof` (web only) is the value of the "same browser" cookie: opening
 * the link in that browser signs in too (#155, see signup-proof.ts). Its hash
 * is stored only when an account is created, but the caller sets the cookie
 * on every successful answer, so the cookie reveals nothing either.
 *
 * Emails are never refused as taken (#213), so registration doesn't tell
 * anyone which addresses have accounts:
 * - an address held by a verified account gets the same answer, and its
 *   owner gets a "someone tried to sign up" note instead of a link;
 * - an address held by an unverified sign-up is handed to the new one
 *   (the old one is deleted), so nobody can squat someone else's email.
 *   Whoever owns the inbox is the only one who can finish either.
 * Usernames are public, so a taken one is still refused.
 */
export async function registerUser(
  input: Record<string, unknown>,
  ip: string,
  options: { signupProof?: string } = {}
): Promise<ServiceResult<VerificationSent>> {
  const { success: allowed } = await checkRateLimit(registerRateLimit, ip);
  if (!allowed) return fail("RATE_LIMITED", "Too many registrations from this IP. Please try again later.");

  const validated = RegisterSchema.safeParse(input);
  if (!validated.success) return invalid(validated.error, "Check the details you entered.", "Validation failed: ");
  const { email, username, password } = validated.data;
  if (!isBetaAllowed(email)) return fail("FORBIDDEN", BETA_CLOSED_MESSAGE);
  const weak = passwordStrengthError(password, [username, email]);
  if (weak) return fail("INVALID", weak);

  try {
    await deleteStaleUnverifiedAccounts().catch((error) => console.error("Unverified account cleanup failed:", error));

    // Hashed before any lookup, so every answer takes about as long.
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const byUsername = await prisma.user.findFirst({ where: { username }, select: { email: true } });
    if (byUsername && byUsername.email !== email) return fail("CONFLICT", "Username already taken");
    if (await isUsernameRetired(username)) return fail("CONFLICT", "Username already taken");

    const byEmail = await prisma.user.findUnique({ where: { email }, select: { id: true, emailVerified: true } });
    if (byEmail?.emailVerified) {
      // Awaited like the verification email below, so both answers take
      // about as long.
      await sendSignUpAttemptEmail(email).catch((err) => console.error("Sign-up attempt email failed:", err));
      return ok(SIGN_UP_SENT, { email, emailSent: true });
    }

    const userEmail = await prisma.$transaction(async (tx) => {
      // An unverified sign-up for this address gives way (see above).
      if (byEmail) await tx.user.deleteMany({ where: { id: byEmail.id, ...unverifiedSignUp } });
      const user = await tx.user.create({ data: { email, username, passwordHash }, select: { id: true, email: true } });
      await recordOrigin(tx, "SIGN_UP", user.id, user.id);
      if (options.signupProof) await storeSignupProof(tx, user.email!, options.signupProof);
      return user.email!;
    });

    try {
      await sendFreshVerificationEmail(userEmail);
      return ok(SIGN_UP_SENT, { email: userEmail, emailSent: true });
    } catch {
      return ok(
        "Account created but failed to send verification email. Please try logging in and requesting a new one.",
        { email: userEmail, emailSent: false }
      );
    }
  } catch (error) {
    // Two sign-ups racing for the same name, or an unverified OAuth account
    // holding the email: the unique index decides.
    if (isUniqueViolation(error)) return fail("CONFLICT", "Username or email already taken");
    console.error("Registration error:", error);
    return fail("INTERNAL", "An error occurred during registration");
  }
}

/**
 * Sets email + username for the signed-in account (created through OAuth),
 * then asks for email verification again. `userId` must come from the
 * caller's session, never from the request body.
 */
export async function completeOnboarding(
  userId: string,
  input: Record<string, unknown>,
  ip: string
): Promise<ServiceResult<VerificationSent>> {
  const { success: allowed } = await checkRateLimit(registerRateLimit, ip);
  if (!allowed) return fail("RATE_LIMITED", "Too many requests. Please try again later.");

  const validated = OnboardingSchema.safeParse(input);
  if (!validated.success) return invalid(validated.error, "Check the details you entered.", "Validation failed: ");
  const { email, username } = validated.data;

  // Onboarding gives a username once. Without this, any signed-in account
  // could rename itself here, though usernames can't be changed (#140).
  const self = await prisma.user.findUnique({ where: { id: userId }, select: { username: true } });
  if (!self) return fail("FORBIDDEN", "Not authenticated.");
  if (self.username) return fail("FORBIDDEN", "Your account already has a username.");

  try {
    const existingUser = await prisma.user.findFirst({
      where: { OR: [{ email }, { username }], NOT: { id: userId } },
      select: { email: true, username: true },
    });
    if (existingUser) {
      if (existingUser.email === email) return fail("CONFLICT", "Email already in use");
      if (sameUsername(existingUser.username, username)) return fail("CONFLICT", "Username already taken");
    }
    if (await isUsernameRetired(username)) return fail("CONFLICT", "Username already taken");

    await prisma.user.update({
      where: { id: userId },
      data: { email, username, emailVerified: null },
    });

    try {
      await sendFreshVerificationEmail(email);
      return ok("Check your email to verify it.", { email, emailSent: true });
    } catch {
      return ok(
        "Onboarding successful but failed to send verification email. Please try logging in and requesting a new one.",
        { email, emailSent: false }
      );
    }
  } catch (err) {
    if (isUniqueViolation(err)) return fail("CONFLICT", "Username or email already taken");
    console.error("Onboarding error:", err);
    return fail("INTERNAL", "Something went wrong during onboarding.");
  }
}

const RESEND_MESSAGE = "If that account still needs verifying, a new link is on its way.";

/**
 * Sends a fresh verification link. The answer is the same whether the
 * address is unknown, already verified or waiting, and the email is sent in
 * the background, so neither the reply nor its timing reveals accounts.
 */
export async function resendVerificationEmail(email: string, ip: string): Promise<ServiceResult> {
  const { success: allowed } = await checkRateLimit(emailRateLimit, ip);
  if (!allowed) return fail("RATE_LIMITED", "Too many emails sent. Please wait before trying again.");
  if (!email || typeof email !== "string") return fail("INVALID", "No email provided.");

  const existingUser = await prisma.user.findFirst({ where: { email }, select: { emailVerified: true } });
  if (existingUser && !existingUser.emailVerified) {
    void sendFreshVerificationEmail(email).catch((err) => console.error("Resend error:", err));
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

/**
 * Confirms an email-verification link. `alreadyVerified` is set when the
 * account was verified before (a second click, or a mail scanner that
 * opened the link first), so the page can say so instead of erroring.
 *
 * The token is spent, except while the browser that registered can still
 * continue straight in with it (#155): then it stays until it expires, so a
 * scanner's visit doesn't use up the human's click.
 */
export async function verifyEmailToken(
  token: string | undefined
): Promise<{ ok: true; alreadyVerified?: true } | { ok: false; error: string }> {
  if (!token) return { ok: false, error: "Invalid or missing verification token." };

  // Only the hash is stored (#213).
  const hash = hashEmailToken(token);
  const existingToken = await prisma.verificationToken.findUnique({ where: { token: hash } });
  if (!existingToken) return { ok: false, error: "This link has already been used or has expired. Try logging in." };
  if (existingToken.expires.getTime() < Date.now()) {
    return { ok: false, error: "This link has expired. Log in to request a new one." };
  }

  const user = await prisma.user.findFirst({
    where: { email: existingToken.identifier },
    select: { id: true, emailVerified: true },
  });
  if (!user) return { ok: false, error: "User associated with this token does not exist." };

  const keepToken = await hasSignupProof(existingToken.identifier);
  await prisma.$transaction([
    ...(user.emailVerified ? [] : [prisma.user.update({ where: { id: user.id }, data: { emailVerified: new Date() } })]),
    ...(keepToken ? [] : [prisma.verificationToken.delete({ where: { token: hash } })]),
  ]);
  return user.emailVerified ? { ok: true, alreadyVerified: true } : { ok: true };
}
