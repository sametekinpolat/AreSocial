"use server";

import { AuthError } from "next-auth";
import { cookies } from "next/headers";
import { signIn } from "@/auth";
import { linkToken } from "@/lib/api/email-links";
import { checkRateLimit, loginRateLimit } from "@/lib/rate-limit";
import { getRequestIp } from "@/lib/request-ip";
import { toActionState, type ActionState } from "@/lib/services/result";
import { checkSignUpLink, refuseSignUp, verifySignUpWithPassword } from "@/lib/services/signup-link";
import { SIGNUP_PROOF_COOKIE, signupProofCookie } from "@/lib/services/signup-proof";

export type VerifyResult = { ok: true; alreadyVerified?: true } | { ok: false; error: string };

/**
 * `signedIn`: the session cookie is set; the page refreshes the client session
 * and goes home. `confirm`: the proof no longer fits; the page asks for the
 * account's password instead.
 */
export type ContinueResult = VerifyResult | { signedIn: true } | { confirm: { username: string | null } };

/**
 * The /verify page's "Continue" step, when this browser has a sign-up proof
 * cookie (#155). Link + cookie: verify and sign in; the page then goes home
 * (onboarding redirects still apply). If they don't belong together, nothing
 * is verified (#397).
 */
export async function continueAfterVerifyAction(_prev: ContinueResult | null, formData: FormData): Promise<ContinueResult> {
  const token = linkToken(formData.get("token"));
  const jar = await cookies();
  const proof = jar.get(SIGNUP_PROOF_COOKIE)?.value;
  if (token && proof) {
    let signedIn = false;
    try {
      await signIn("email-verification", { token, proof, redirect: false });
      signedIn = true;
    } catch (error) {
      if (!(error instanceof AuthError)) throw error;
    }
    if (signedIn) {
      jar.delete({ name: SIGNUP_PROOF_COOKIE, path: signupProofCookie().path });
      return { signedIn: true };
    }
  }
  const link = await checkSignUpLink(token);
  if (!link.ok) return { ok: false, error: link.error };
  return link.data.verified ? { ok: true, alreadyVerified: true } : { confirm: { username: link.data.username } };
}

/** "Verify and log in" away from the browser that registered (#397). Only verifies; the page logs in next with `email`. */
export async function verifyWithPasswordAction(
  token: string,
  password: string
): Promise<{ ok: true; email: string } | { ok: false; error: string }> {
  const { success: allowed } = await checkRateLimit(loginRateLimit, await getRequestIp());
  if (!allowed) return { ok: false, error: "Too many login attempts. Please try again later." };
  if (typeof password !== "string" || !password) return { ok: false, error: "Password is required" };

  const result = await verifySignUpWithPassword(linkToken(token), password);
  return result.ok ? { ok: true, email: result.data.email } : { ok: false, error: result.error };
}

/** "I didn't sign up" (#397). Works signed out. */
export async function refuseSignUpAction(token: string): Promise<ActionState> {
  return toActionState(await refuseSignUp(linkToken(token)));
}
