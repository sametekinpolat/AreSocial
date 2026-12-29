"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { CONNECT_PROOF_COOKIE, signIn } from "@/auth";
import { configuredOAuthProviders, isOAuthProvider } from "@/lib/auth-providers";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { addPassword, disconnectProvider, startConnect } from "@/lib/services/sign-in-methods";
import { toActionState, type ActionState } from "@/lib/services/result";
import { requireViewer } from "@/lib/viewer";

/** Settings → Sign-in methods (#147). */

const SIGNED_OUT = "Please log in to change your settings.";
const RETURN_TO = "/settings/account?connected=1#sign-in-methods";

/**
 * Starts the provider's sign-in while signed in, which links the provider
 * account to this user (Auth.js account linking). Needs the password, and a
 * code when 2FA is on (#392); the callback finds the proof of that in a
 * cookie. Redirects to the provider;
 * Auth.js comes back to Settings, or to /login?error=… which the route guard
 * sends back to Settings with the error (auth.config.ts).
 */
export async function connectProviderAction(
  provider: string,
  input: { password: string; code?: string }
): Promise<ActionState> {
  const { user, refused } = await requireViewer(SIGNED_OUT);
  if (refused) return refused;
  if (!user.sessionId) return { error: SIGNED_OUT };
  if (!isOAuthProvider(provider) || !configuredOAuthProviders().includes(provider)) {
    return { error: "That sign-in method isn't available." };
  }
  const started = await startConnect({ userId: user.id, sid: user.sessionId, provider }, input);
  if (!started.ok) return toActionState(started);
  (await cookies()).set(CONNECT_PROOF_COOKIE, started.data.proof, {
    httpOnly: true,
    // Lax: the provider sends the browser back from its own site.
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: AUTH_LIMITS.connectProofTtlMinutes * 60,
  });
  await signIn(provider, { redirectTo: RETURN_TO });
  return {};
}

export async function disconnectProviderAction(provider: string): Promise<ActionState> {
  const { userId, refused } = await requireViewer(SIGNED_OUT);
  if (refused) return refused;
  const result = await disconnectProvider(userId, provider);
  if (result.ok) revalidatePath("/settings/account");
  return toActionState(result);
}

export async function addPasswordAction(formData: FormData): Promise<ActionState> {
  const { userId, refused } = await requireViewer(SIGNED_OUT);
  if (refused) return refused;
  const result = await addPassword(userId, { password: formData.get("password"), confirm: formData.get("confirm") });
  if (result.ok) revalidatePath("/settings/account");
  return toActionState(result);
}
