"use server";

import { redirect } from "next/navigation";
import { auth, signIn, signOut, unstable_update } from "@/auth";
import { cancelAccountDeletion, requestAccountDeletion } from "@/lib/services/account-deletion";
import type { DeletionRequestInput } from "@aresocial/shared/validations/account-deletion";

/** Account deletion (#144). The account always comes from the session. */

export async function requestAccountDeletionAction(input: DeletionRequestInput): Promise<{ error: string }> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Please sign in again." };
  const result = await requestAccountDeletion(session.user.id, input, { reauthenticatedAt: session.user.oauthSignedInAt });
  if (!result.ok) return { error: result.error };
  // Every session has ended; this one leaves now. Signing in again shows
  // the "Cancel deletion" screen.
  await signOut({ redirectTo: "/login?deletion=scheduled" });
  return { error: "" };
}

/** Accounts without a password confirm with a fresh sign-in, then come back here. */
export async function reauthenticateWithGithubAction() {
  await signIn("github", { redirectTo: "/settings/account/delete" });
}

export async function cancelAccountDeletionAction(): Promise<{ error: string }> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Please sign in again." };
  const result = await cancelAccountDeletion(session.user.id);
  if (!result.ok) return { error: result.error };
  // Moves this session's token off the deletion screen (checkSessionToken
  // re-reads the account on update).
  await unstable_update({});
  redirect("/");
}

export async function signOutFromDeletionAction() {
  await signOut({ redirectTo: "/login" });
}
