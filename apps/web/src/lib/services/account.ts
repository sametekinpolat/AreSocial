import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { generateVerificationToken } from "@/lib/tokens";
import { sendVerificationEmail } from "@/lib/mail";
import { ChooseUsernameSchema, OnboardingSchema, RegisterSchema, SetPasswordSchema } from "@aresocial/shared/validations/auth";
import { fail, invalid, isUniqueViolation, ok, type ServiceResult } from "@/lib/services/result";
import { checkRateLimit, emailRateLimit, registerRateLimit } from "@/lib/rate-limit";
import { passwordStrengthError } from "@aresocial/shared/password-strength";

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

/**
 * Creates a password account and emails a verification link. No session or
 * tokens: the user verifies, then signs in. If the email fails, the account
 * still exists and `emailSent` is false, so the client can offer a resend.
 */
export async function registerUser(input: Record<string, unknown>, ip: string): Promise<ServiceResult<VerificationSent>> {
  const { success: allowed } = await checkRateLimit(registerRateLimit, ip);
  if (!allowed) return fail("RATE_LIMITED", "Too many registrations from this IP. Please try again later.");

  const validated = RegisterSchema.safeParse(input);
  if (!validated.success) return invalid(validated.error, "Check the details you entered.", "Validation failed: ");
  const { email, username, password } = validated.data;
  const weak = passwordStrengthError(password, [username, email]);
  if (weak) return fail("INVALID", weak);

  try {
    const existingUser = await prisma.user.findFirst({
      where: { OR: [{ email }, { username }] },
      select: { email: true, username: true },
    });
    if (existingUser) {
      if (existingUser.email === email) return fail("CONFLICT", "Email already in use");
      if (sameUsername(existingUser.username, username)) return fail("CONFLICT", "Username already taken");
      return fail("CONFLICT", "User already exists");
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await prisma.user.create({
      data: { email, username, passwordHash },
      select: { email: true },
    });
    const userEmail = user.email!;

    try {
      await sendFreshVerificationEmail(userEmail);
      return ok("Account created. Check your email to verify it.", { email: userEmail, emailSent: true });
    } catch {
      return ok(
        "Account created but failed to send verification email. Please try logging in and requesting a new one.",
        { email: userEmail, emailSent: false }
      );
    }
  } catch (error) {
    // Two sign-ups racing for the same name: the unique index decides.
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

/** Confirms an email-verification link. */
export async function verifyEmailToken(
  token: string | undefined
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!token) return { ok: false, error: "Invalid or missing verification token." };

  const existingToken = await prisma.verificationToken.findFirst({ where: { token } });
  if (!existingToken) return { ok: false, error: "Verification token is invalid or has expired." };
  if (existingToken.expires.getTime() < Date.now()) {
    return { ok: false, error: "This link has expired. Log in to request a new one." };
  }

  const user = await prisma.user.findFirst({
    where: { email: existingToken.identifier },
    select: { id: true },
  });
  if (!user) return { ok: false, error: "User associated with this token does not exist." };

  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { emailVerified: new Date() } }),
    prisma.verificationToken.delete({ where: { token } }),
  ]);
  return { ok: true };
}
