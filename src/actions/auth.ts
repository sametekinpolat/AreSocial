"use server";

import { signIn, signOut, auth } from "@/auth";
import { AuthError } from "next-auth";
import { headers } from "next/headers";
import { LoginSchema } from "@/lib/validations/auth";
import { checkRateLimit, loginRateLimit } from "@/lib/rate-limit";
import {
  completeOnboarding,
  findLoginAccount,
  registerUser,
  resendVerificationEmail,
  setInitialPassword,
} from "@/lib/services/account";
import { requestPasswordReset, resetPassword } from "@/lib/services/password-reset";
import { isUsernameAvailable } from "@/lib/services/users";

async function getIp() {
  const currentHeaders = await headers();
  const forwardedFor = currentHeaders.get("x-forwarded-for");
  const realIp = currentHeaders.get("x-real-ip");
  if (forwardedFor) return forwardedFor.split(",")[0].trim();
  if (realIp) return realIp.trim();
  return "127.0.0.1"; // DEFAULT IP IF LOCAL
}

export async function loginAction(formData: FormData) {
  const ip = await getIp();
  const { success: rlSuccess } = await checkRateLimit(loginRateLimit, ip);

  if (!rlSuccess) {
    return { error: "Too many login attempts. Please try again later." };
  }

  const rawData = Object.fromEntries(formData.entries());
  const validated = LoginSchema.safeParse(rawData);

  if (!validated.success) {
    return { error: validated.error.issues[0].message };
  }

  const { identifier, password } = validated.data;
  const existingUser = await findLoginAccount(identifier);

  try {
    await signIn("credentials", {
      identifier,
      password,
      redirect: false,
    });
    return { success: true };
  } catch (error) {
    if (error instanceof AuthError) {
      if (error.type === "CredentialsSignin" || error.message.includes("CredentialsSignin")) {
        return { error: "Invalid credentials" };
      }
      if (error.type === "AccessDenied") {
        return {
          error: "Please verify your email to log in.",
          requiresVerification: true,
          email: existingUser?.email ?? identifier,
        };
      }
      return { error: "Something went wrong during login" };
    }

    if (
      error instanceof Error &&
      error.message.includes("AccessDenied") &&
      existingUser?.email &&
      !existingUser.emailVerified
    ) {
      return {
        error: "Please verify your email to log in.",
        requiresVerification: true,
        email: existingUser.email,
      };
    }

    throw error;
  }
}

export async function loginWithGithub() {
  await signIn("github");
}

export async function logoutAction() {
  await signOut();
}

export async function checkUsernameAvailability(username: string) {
  return isUsernameAvailable(username);
}

export async function resendVerificationEmailAction(email: string) {
  return resendVerificationEmail(email, await getIp());
}

export async function registerAction(formData: FormData) {
  return registerUser(Object.fromEntries(formData.entries()), await getIp());
}

export async function completeOnboardingAction(formData: FormData) {
  // The account comes from the session; any userId in the form is ignored.
  const session = await auth();
  if (!session?.user?.id) return { error: "Not authenticated." };

  return completeOnboarding(session.user.id, Object.fromEntries(formData.entries()), await getIp());
}

export async function setPasswordAction(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Not authenticated." };

  return setInitialPassword(session.user.id, {
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
}

export async function requestPasswordResetAction(formData: FormData) {
  return requestPasswordReset({ email: formData.get("email") }, await getIp());
}

export async function resetPasswordAction(token: string, formData: FormData) {
  return resetPassword(token, { password: formData.get("password"), confirm: formData.get("confirm") });
}
