"use server";

import { AuthError } from "next-auth";
import { cookies } from "next/headers";
import { signIn } from "@/auth";
import { verifyEmailToken } from "@/lib/services/account";
import { SIGNUP_PROOF_COOKIE, signupProofCookie } from "@/lib/services/signup-proof";

export type VerifyResult = { ok: true; alreadyVerified?: true } | { ok: false; error: string };

/** `signedIn`: the session cookie is set; the page refreshes the client session and goes home. */
export type ContinueResult = VerifyResult | { signedIn: true };

/**
 * The /verify page's "Continue" step, when this browser has a sign-up proof
 * cookie (#155). Link + cookie: verify and sign in; the page then goes home
 * (onboarding redirects still apply). Otherwise only verify, like a visit without the
 * cookie, and let the page show the result.
 */
export async function continueAfterVerifyAction(_prev: ContinueResult | null, formData: FormData): Promise<ContinueResult> {
  const token = formData.get("token");
  if (typeof token !== "string" || !token) return { ok: false, error: "Invalid or missing verification token." };

  const jar = await cookies();
  const proof = jar.get(SIGNUP_PROOF_COOKIE)?.value;
  if (proof) {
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
  return verifyEmailToken(token);
}
