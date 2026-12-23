"use server";

import { revalidatePath } from "next/cache";
import type { Session } from "next-auth";
import { auth, unstable_update as updateSession } from "@/auth";
import {
  cancelEmailChange,
  cancelMembershipChange,
  changePassword,
  requestEmailChange,
  requestMembershipChange,
  updatePreferences,
  updateProfile,
  // Not a React hook, whatever its name says.
  useUniversityAsContact as setUniversityAsContact,
  type AddressChangeInput,
} from "@/lib/services/settings";
import { requestDataExport } from "@/lib/services/data-export";
import { limitAction } from "@/lib/action-limits";
import { endOtherSessions, endSession, type CurrentSession } from "@/lib/services/sessions";
import { toActionState, type ActionState } from "@/lib/services/result";
import { setProfilePrivacy } from "@/lib/services/profile-privacy";
import type { ProfilePrivacyInput } from "@aresocial/shared/validations/profile-privacy";

const SIGNED_OUT: ActionState = { error: "Please log in to change your settings." };

async function viewerId() {
  const session = await auth();
  return session?.user?.id ?? null;
}

/** The signed-in user and this browser's session (#266). */
async function viewer(): Promise<{ userId: string; current: CurrentSession } | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  const sid = session.user.sessionId;
  return { userId: session.user.id, current: sid ? { kind: "web", id: sid } : null };
}

export async function updateProfileAction(formData: FormData): Promise<ActionState> {
  const userId = await viewerId();
  if (!userId) return SIGNED_OUT;

  const result = await updateProfile(userId, { name: formData.get("name") });
  if (result.ok) revalidatePath("/", "layout");
  return toActionState(result);
}

/** Settings → Privacy → Profile visibility (#317): the switches that change. */
export async function setProfilePrivacyAction(input: ProfilePrivacyInput): Promise<ActionState> {
  const userId = await viewerId();
  if (!userId) return SIGNED_OUT;
  const result = await setProfilePrivacy(userId, input);
  if (result.ok) revalidatePath("/settings/privacy");
  return toActionState(result);
}

export async function updateThemeAction(theme: string): Promise<ActionState> {
  const userId = await viewerId();
  if (!userId) return SIGNED_OUT;
  return toActionState(await updatePreferences(userId, { theme }));
}

/** Needs the password, and a code when 2FA is on (#394). */
export async function requestEmailChangeAction(input: AddressChangeInput): Promise<ActionState> {
  const me = await viewer();
  if (!me) return SIGNED_OUT;

  const result = await requestEmailChange(me.userId, input, me.current);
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

/** A new university (membership) address, proven by a link (#274). The same proof as a contact address. */
export async function requestMembershipChangeAction(input: AddressChangeInput): Promise<ActionState> {
  const me = await viewer();
  if (!me) return SIGNED_OUT;

  const result = await requestMembershipChange(me.userId, input, me.current);
  if (result.ok) revalidatePath("/settings/account");
  return toActionState(result);
}

export async function cancelMembershipChangeAction(): Promise<ActionState> {
  const userId = await viewerId();
  if (!userId) return SIGNED_OUT;

  const result = await cancelMembershipChange(userId);
  if (result.ok) revalidatePath("/settings/account");
  return toActionState(result);
}

/** Sends emails to the university address again instead of a personal one (#274). */
export async function chooseUniversityContactAction(): Promise<ActionState> {
  const userId = await viewerId();
  if (!userId) return SIGNED_OUT;

  const result = await setUniversityAsContact(userId);
  if (result.ok) revalidatePath("/", "layout");
  return toActionState(result);
}

export async function changePasswordAction(formData: FormData): Promise<ActionState> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return SIGNED_OUT;

  const result = await changePassword(
    userId,
    {
      currentPassword: formData.get("currentPassword"),
      password: formData.get("password"),
      confirm: formData.get("confirm"),
    },
    { webSessionId: session.user.sessionId ?? null }
  );
  if (result.ok) {
    // The change signed every session out. Move this one's token to the new
    // version; the cookie is set in this action's response. The payload is
    // read by checkSessionToken, not stored in the session.
    // If this fails the password is still changed; this session signs out too.
    await updateSession({ sessionProof: result.data.sessionProof } as unknown as Partial<Session>).catch((error) =>
      console.error("changePasswordAction: session refresh failed", error)
    );
    // The change cancels pending email and staff links (#395), and ends the other devices.
    revalidatePath("/settings/account");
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

/** Settings → Devices (#266): signs one browser or phone out. */
export async function endSessionAction(kind: string, sessionId: string): Promise<ActionState> {
  const me = await viewer();
  if (!me) return SIGNED_OUT;
  const limited = await limitAction("session", me.userId);
  if (limited) return toActionState(limited);

  const result = await endSession(me.userId, kind, sessionId);
  revalidatePath("/settings/account");
  return toActionState(result);
}

/** Settings → Devices (#266): signs every other browser and phone out. This browser stays signed in. */
export async function endOtherSessionsAction(): Promise<ActionState> {
  const me = await viewer();
  if (!me) return SIGNED_OUT;
  const limited = await limitAction("session", me.userId);
  if (limited) return toActionState(limited);

  const result = await endOtherSessions(me.userId, me.current);
  revalidatePath("/settings/account");
  return toActionState(result);
}
