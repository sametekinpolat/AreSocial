"use server";

import { redirect } from "next/navigation";
import { signIn, signOut, unstable_update } from "@/auth";
import { accountGate, GATE_PAGES } from "@/lib/account-gate";
import { cancelAccountDeletion, requestAccountDeletion } from "@/lib/services/account-deletion";
import { linkedSignInProviders } from "@/lib/services/sign-in-methods";
import type { DeletionRequestInput } from "@aresocial/shared/validations/account-deletion";
import { requireViewer } from "@/lib/viewer";

/** Account deletion (#144). The account always comes from the session. */

export async function requestAccountDeletionAction(input: DeletionRequestInput): Promise<{ error: string }> {
  const session = await requireViewer("Please sign in again.");
  if (session.refused) return session.refused;
  const result = await requestAccountDeletion(session.user.id, input, { reauthenticatedAt: session.user.oauthSignedInAt });
  if (!result.ok) return { error: result.error };
  // Every session has ended; this one leaves now. Signing in again shows
  // the "Cancel deletion" screen.
  await signOut({ redirectTo: "/login?deletion=scheduled" });
  return { error: "" };
}

/** Accounts without a password confirm with a fresh sign-in, then come back here. */
export async function reauthenticateAction(provider: string): Promise<{ error: string }> {
  const session = await requireViewer("Please sign in again.");
  if (session.refused) return session.refused;
  // Only a provider already linked to this account: confirming never links a new one.
  if (!(await linkedSignInProviders(session.user.id)).some((p) => p === provider)) {
    return { error: "That sign-in method isn't linked to your account." };
  }
  await signIn(provider, { redirectTo: "/settings/account/delete" });
  return { error: "" };
}

export async function cancelAccountDeletionAction(): Promise<{ error: string }> {
  const session = await requireViewer("Please sign in again.", { allowPendingDeletion: true });
  if (session.refused) return session.refused;
  const result = await cancelAccountDeletion(session.user.id);
  if (!result.ok) return { error: result.error };
  // Moves this session's token off the deletion screen (checkSessionToken
  // re-reads the account on update), and on to what it has to do next, if anything.
  const updated = await unstable_update({});
  const gate = updated?.user && accountGate(updated.user);
  redirect(gate ? GATE_PAGES[gate] : "/");
}

export async function signOutFromDeletionAction() {
  await signOut({ redirectTo: "/login" });
}
