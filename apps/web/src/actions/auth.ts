"use server";

import { withWebOrigin } from "@/lib/web-origin";
import { AccountRateLimited, signIn, signOut, auth } from "@/auth";
import { AuthError } from "next-auth";
import { LoginSchema } from "@aresocial/shared/validations/auth";
import { checkRateLimit, loginRateLimit } from "@/lib/rate-limit";
import {
  chooseUsername,
  completeOnboarding,
  findLoginAccount,
  registerUser,
  resendVerificationEmail,
  setInitialPassword,
} from "@/lib/services/account";
import type { VerificationSent } from "@/lib/services/account";
import { requestPasswordReset, resetPassword } from "@/lib/services/password-reset";
import { confirmNotMe } from "@/lib/services/not-me";
import type { ServiceResult } from "@/lib/services/result";
import { checkUsername } from "@/lib/services/users";
import { getRequestIp } from "@/lib/request-ip";
import { cookies } from "next/headers";
import { newSignupProof, SIGNUP_PROOF_COOKIE, signupProofCookie } from "@/lib/services/signup-proof";

const getIp = getRequestIp;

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
      if (error instanceof AccountRateLimited) {
        return { error: "Too many failed sign-ins for this account. Please try again later." };
      }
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
  return checkUsername(username);
}

/**
 * The shape the auth forms read: `error` to show, plus any data. When an
 * account was created but its email failed, `email` and `error` are both set.
 */
type FormResult<T> = { success?: true; error?: string } & Partial<T>;

/** Verification results: a created account whose email failed still has an `error` to show. */
function toVerificationForm(result: ServiceResult<VerificationSent>): FormResult<VerificationSent> {
  if (!result.ok) return { error: result.error };
  const { email, emailSent } = result.data;
  return emailSent ? { success: true, email, emailSent } : { error: result.message, email, emailSent };
}

export async function resendVerificationEmailAction(email: string) {
  const result = await resendVerificationEmail(email, await getIp());
  return result.ok ? { success: true as const } : { error: result.error };
}

export async function registerAction(formData: FormData) {
  // Lets this browser continue straight in from the emailed link (#155).
  // Set on every successful answer, so it doesn't reveal whether the email
  // already had an account.
  const signupProof = newSignupProof();
  const ip = await getIp();
  const result = await withWebOrigin(() => registerUser(Object.fromEntries(formData.entries()), ip, { signupProof }));
  if (result.ok) (await cookies()).set(SIGNUP_PROOF_COOKIE, signupProof, signupProofCookie());
  return toVerificationForm(result);
}

export async function completeOnboardingAction(formData: FormData) {
  // The account comes from the session; any userId in the form is ignored.
  const session = await auth();
  if (!session?.user?.id) return { error: "Not authenticated." };

  return toVerificationForm(await completeOnboarding(session.user.id, Object.fromEntries(formData.entries()), await getIp()));
}

export async function chooseUsernameAction(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Not authenticated." };

  const result = await chooseUsername(session.user.id, { username: formData.get("username") });
  return result.ok ? { success: true as const, username: result.data.username } : { error: result.error };
}

export async function setPasswordAction(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Not authenticated." };

  const result = await setInitialPassword(session.user.id, {
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  return result.ok ? { success: true as const } : { error: result.error };
}

export async function requestPasswordResetAction(formData: FormData) {
  return requestPasswordReset({ email: formData.get("email") }, await getIp());
}

export async function resetPasswordAction(token: string, formData: FormData) {
  return resetPassword(token, { password: formData.get("password"), confirm: formData.get("confirm") });
}

/** "This wasn't me" (#266): ends every session and sends a reset link. Works signed out. */
export async function confirmNotMeAction(token: string) {
  return confirmNotMe(token, await getRequestIp());
}
