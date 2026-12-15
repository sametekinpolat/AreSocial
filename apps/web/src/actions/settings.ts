"use server";

import { revalidatePath } from "next/cache";
import type { Session } from "next-auth";
import { auth, unstable_update as updateSession } from "@/auth";
import {
  cancelEmailChange,
  changePassword,
  requestEmailChange,
  updatePreferences,
  updateProfile,
} from "@/lib/services/settings";
import { requestDataExport } from "@/lib/services/data-export";
import { revokeAllMobileSessions, revokeMobileSession } from "@/lib/services/mobile-auth";
import { toActionState, type ActionState } from "@/lib/services/result";

const SIGNED_OUT: ActionState = { error: "Please log in to change your settings." };

async function viewerId() {
  const session = await auth();
  return session?.user?.id ?? null;
}

export async function updateProfileAction(formData: FormData): Promise<ActionState> {
  const userId = await viewerId();
  if (!userId) return SIGNED_OUT;

  const result = await updateProfile(userId, { name: formData.get("name") });
  if (result.ok) revalidatePath("/", "layout");
  return toActionState(result);
}

export async function updateThemeAction(theme: string): Promise<ActionState> {
  const userId = await viewerId();
  if (!userId) return SIGNED_OUT;
  return toActionState(await updatePreferences(userId, { theme }));
}

export async function requestEmailChangeAction(formData: FormData): Promise<ActionState> {
  const userId = await viewerId();
  if (!userId) return SIGNED_OUT;

  const result = await requestEmailChange(userId, { email: formData.get("email") });
  if (result.ok) revalidatePath("/settings/account");
  return toActionState(result);
}

export async function cancelEmailChangeAction(): Promise<ActionState> {
  const userId = await viewerId();
  if (!userId) return SIGNED_OUT;

  const result = await cancelEmailChange(userId);
  if (result.ok) revalidatePath("/settings/account");
  return toActionState(result);
}

export async function changePasswordAction(formData: FormData): Promise<ActionState> {
  const userId = await viewerId();
  if (!userId) return SIGNED_OUT;

  const result = await changePassword(userId, {
    currentPassword: formData.get("currentPassword"),
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (result.ok) {
    // The change signed every session out. Move this one's token to the new
    // version; the cookie is set in this action's response. The payload is
    // read by checkSessionToken, not stored in the session.
    // If this fails the password is still changed; this session signs out too.
    await updateSession({ sessionProof: result.data.sessionProof } as unknown as Partial<Session>).catch((error) =>
      console.error("changePasswordAction: session refresh failed", error)
    );
  }
  return toActionState(result);
}

/** "Download your data" (#157): queues a new export. */
export async function requestDataExportAction(): Promise<ActionState> {
  const userId = await viewerId();
  if (!userId) return SIGNED_OUT;

  const result = await requestDataExport(userId);
  if (result.ok) revalidatePath("/settings/privacy");
  return toActionState(result);
}

/** Settings → Devices (#160): signs one mobile device out. */
export async function revokeMobileSessionAction(sessionId: string): Promise<ActionState> {
  const userId = await viewerId();
  if (!userId) return SIGNED_OUT;

  const result = await revokeMobileSession(userId, sessionId);
  revalidatePath("/settings/account");
  return toActionState(result);
}

/** Settings → Devices (#160): signs every mobile device out. This browser stays signed in. */
export async function revokeAllMobileSessionsAction(): Promise<ActionState> {
  const userId = await viewerId();
  if (!userId) return SIGNED_OUT;

  const result = await revokeAllMobileSessions(userId);
  revalidatePath("/settings/account");
  return toActionState(result);
}
