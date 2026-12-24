"use server";

import { configuredOAuthProviders, isOAuthProvider } from "@/lib/auth-providers";
import { withWebOrigin } from "@/lib/web-origin";
import { AccountRateLimited, signIn, signOut, auth, TRUSTED_DEVICE_COOKIE, TwoFactorFailed, TwoFactorRequired } from "@/auth";
import { sendSignInEmailCode } from "@/lib/services/two-factor";
import { newToken as newTrustedDeviceToken } from "@/lib/two-factor/crypto";
import { TWO_FACTOR_LIMITS } from "@aresocial/shared/validations/two-factor";
import { AuthError } from "next-auth";
import { LoginSchema } from "@aresocial/shared/validations/auth";
import { checkRateLimit, loginRateLimit } from "@/lib/rate-limit";
import {
  chooseUsername,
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
      // Two-factor authentication (#348): the page asks for a code next.
      if (error instanceof TwoFactorRequired) {
        return {
          twoFactor: {
            challenge: error.secondStep.challenge,
            expiresAt: error.secondStep.expiresAt.toISOString(),
            methods: error.secondStep.methods,
          },
        };
      }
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

/**
 * The code step of a sign-in (#348). Form fields: challenge, code and
 * rememberDevice. `expired: true` means the page should go back to the
 * password step. With "Remember this device", the cookie is set only once
 * the sign-in succeeded.
 */
export async function loginTwoFactorAction(
  formData: FormData
): Promise<{ success: true } | { error: string; expired?: boolean }> {
  const ip = await getIp();
  const { success: allowed } = await checkRateLimit(loginRateLimit, ip);
  if (!allowed) return { error: "Too many login attempts. Please try again later." };

  const remember = formData.get("rememberDevice");
  const rememberDevice = remember === "on" || remember === "true";
  const trustedDeviceToken = rememberDevice ? newTrustedDeviceToken() : undefined;
  try {
    await signIn("two-factor", {
      challenge: formData.get("challenge"),
      code: formData.get("code"),
      rememberDevice: rememberDevice ? "true" : "false",
      ...(trustedDeviceToken ? { trustedDeviceToken } : {}),
      redirect: false,
    });
  } catch (error) {
    if (error instanceof TwoFactorFailed) return { error: error.userMessage, expired: error.reason === "NOT_FOUND" };
    if (error instanceof AuthError) return { error: "Something went wrong during login" };
    throw error;
  }
  if (trustedDeviceToken) {
    (await cookies()).set(TRUSTED_DEVICE_COOKIE, trustedDeviceToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: TWO_FACTOR_LIMITS.trustedDeviceDays * 24 * 3600,
    });
  }
  return { success: true };
}

/** "Email me a code" on the code step (#348). */
export async function sendTwoFactorEmailCodeAction(challenge: string): Promise<{ message: string } | { error: string; expired?: boolean }> {
  const result = await sendSignInEmailCode({ challenge });
  return result.ok ? { message: result.message } : { error: result.error, expired: result.code === "NOT_FOUND" };
}

/** "Continue with …" on the sign-in page; only providers this deployment has keys for (#38). */
export async function loginWithProvider(provider: string) {
  if (!isOAuthProvider(provider) || !configuredOAuthProviders().includes(provider)) return;
  await signIn(provider);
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
  return result.ok ? { success: result.message } : { error: result.error };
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
