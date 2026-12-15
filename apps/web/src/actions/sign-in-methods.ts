"use server";

import { revalidatePath } from "next/cache";
import { auth, signIn } from "@/auth";
import { configuredOAuthProviders, isOAuthProvider } from "@/lib/auth-providers";
import { addPassword, disconnectProvider } from "@/lib/services/sign-in-methods";
import { toActionState, type ActionState } from "@/lib/services/result";

/** Settings → Sign-in methods (#147). */

const SIGNED_OUT: ActionState = { error: "Please log in to change your settings." };
const RETURN_TO = "/settings/account?connected=1#sign-in-methods";

async function viewerId() {
  const session = await auth();
  return session?.user?.id ?? null;
}

/**
 * Starts the provider's sign-in while signed in, which links the provider
 * account to this user (Auth.js account linking). Redirects to the provider;
 * Auth.js comes back to Settings, or to /login?error=… which the route guard
 * sends back to Settings with the error (auth.config.ts).
 */
export async function connectProviderAction(provider: string): Promise<ActionState> {
  if (!(await viewerId())) return SIGNED_OUT;
  if (!isOAuthProvider(provider) || !configuredOAuthProviders().includes(provider)) {
    return { error: "That sign-in method isn't available." };
  }
  await signIn(provider, { redirectTo: RETURN_TO });
  return {};
}

export async function disconnectProviderAction(provider: string): Promise<ActionState> {
  const userId = await viewerId();
  if (!userId) return SIGNED_OUT;
  const result = await disconnectProvider(userId, provider);
  if (result.ok) revalidatePath("/settings/account");
  return toActionState(result);
}

export async function addPasswordAction(formData: FormData): Promise<ActionState> {
  const userId = await viewerId();
  if (!userId) return SIGNED_OUT;
  const result = await addPassword(userId, { password: formData.get("password"), confirm: formData.get("confirm") });
  if (result.ok) revalidatePath("/settings/account");
  return toActionState(result);
}
