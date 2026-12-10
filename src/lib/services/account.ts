import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { generateVerificationToken } from "@/lib/tokens";
import { sendVerificationEmail } from "@/lib/mail";
import { OnboardingSchema, RegisterSchema, SetPasswordSchema } from "@/lib/validations/auth";
import { checkRateLimit, emailRateLimit, registerRateLimit } from "@/lib/rate-limit";
import { passwordStrengthError } from "@/lib/password-strength";

/**
 * Account lifecycle outside of sign-in itself (sign-in is NextAuth's job).
 * These return the exact shapes the auth forms read, extra fields included.
 * Rate limits are keyed by the caller's IP, which the transport supplies.
 */

export const BCRYPT_ROUNDS = 12;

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

export async function registerUser(input: Record<string, unknown>, ip: string) {
  const { success: allowed } = await checkRateLimit(registerRateLimit, ip);
  if (!allowed) return { error: "Too many registrations from this IP. Please try again later." };

  const validated = RegisterSchema.safeParse(input);
  if (!validated.success) {
    return { error: "Validation failed: " + validated.error.issues[0].message };
  }
  const { email, username, password } = validated.data;
  const weak = passwordStrengthError(password, [username, email]);
  if (weak) return { error: weak };

  try {
    const existingUser = await prisma.user.findFirst({
      where: { OR: [{ email }, { username }] },
      select: { email: true, username: true },
    });
    if (existingUser) {
      if (existingUser.email === email) return { error: "Email already in use" };
      if (existingUser.username === username) return { error: "Username already taken" };
      return { error: "User already exists" };
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await prisma.user.create({
      data: { email, username, passwordHash },
      select: { email: true },
    });
    const userEmail = user.email!;

    try {
      await sendFreshVerificationEmail(userEmail);
      return { success: true, emailSent: true, email: userEmail };
    } catch {
      return {
        error:
          "Account created but failed to send verification email. Please try logging in and requesting a new one.",
        emailSent: false,
        email: userEmail,
      };
    }
  } catch (error) {
    console.error("Registration error:", error);
    return { error: "An error occurred during registration" };
  }
}

/**
 * Sets email + username for the signed-in account (created through OAuth),
 * then asks for email verification again. `userId` must come from the
 * caller's session, never from the request body.
 */
export async function completeOnboarding(userId: string, input: Record<string, unknown>, ip: string) {
  const { success: allowed } = await checkRateLimit(registerRateLimit, ip);
  if (!allowed) return { error: "Too many requests. Please try again later." };

  const validated = OnboardingSchema.safeParse(input);
  if (!validated.success) {
    return { error: "Validation failed: " + validated.error.issues[0].message };
  }
  const { email, username } = validated.data;

  try {
    const existingUser = await prisma.user.findFirst({
      where: { OR: [{ email }, { username }], NOT: { id: userId } },
      select: { email: true, username: true },
    });
    if (existingUser) {
      if (existingUser.email === email) return { error: "Email already in use" };
      if (existingUser.username === username) return { error: "Username already taken" };
    }

    await prisma.user.update({
      where: { id: userId },
      data: { email, username, emailVerified: null },
    });

    try {
      await sendFreshVerificationEmail(email);
      return { success: true, email };
    } catch {
      return {
        error:
          "Onboarding successful but failed to send verification email. Please try logging in and requesting a new one.",
        email,
      };
    }
  } catch (err) {
    console.error("Onboarding error:", err);
    return { error: "Something went wrong during onboarding." };
  }
}

export async function resendVerificationEmail(email: string, ip: string) {
  const { success: allowed } = await checkRateLimit(emailRateLimit, ip);
  if (!allowed) return { error: "Too many emails sent. Please wait before trying again." };
  if (!email) return { error: "No email provided." };

  try {
    const existingUser = await prisma.user.findFirst({ where: { email }, select: { emailVerified: true } });
    if (!existingUser) return { error: "User not found." };
    if (existingUser.emailVerified) return { error: "Email is already verified." };

    await sendFreshVerificationEmail(email);
    return { success: true };
  } catch (err) {
    console.error("Resend error:", err);
    return { error: "Failed to send the verification email. Please try again or check SMTP config." };
  }
}

/** Sets the first real password on an account created with a temporary one. */
export async function setInitialPassword(userId: string, input: { password: unknown; confirm: unknown }) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { mustSetPassword: true, username: true, email: true, name: true },
  });
  if (!user?.mustSetPassword) return { error: "Not allowed." };

  const validated = SetPasswordSchema.safeParse(input);
  if (!validated.success) return { error: validated.error.issues[0].message };
  const weak = passwordStrengthError(validated.data.password, [user.username, user.email, user.name]);
  if (weak) return { error: weak };

  const passwordHash = await bcrypt.hash(validated.data.password, BCRYPT_ROUNDS);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash, mustSetPassword: false },
  });
  return { success: true };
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
