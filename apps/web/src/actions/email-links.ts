"use server";

import { revalidatePath } from "next/cache";
import { linkToken } from "@/lib/api/email-links";
import { toActionState, type ActionState, type ServiceResult } from "@/lib/services/result";
import { confirmEmailChange, refuseEmailChange } from "@/lib/services/settings";
import { confirmStaffVerification, refuseStaffVerification } from "@/lib/services/staff-verification";
import { requireViewer } from "@/lib/viewer";

/**
 * The buttons on /confirm-email and /verify-staff (#393). Confirming takes
 * the account from the session, never from the page; refusing works signed out.
 */

async function confirm(run: (userId: string) => Promise<ServiceResult<unknown>>): Promise<ActionState> {
  const session = await requireViewer("Log in to confirm this.");
  if (session.refused) return toActionState(session.refused);
  const result = await run(session.user.id);
  // The address shows in settings, a title on every post and comment.
  if (result.ok) revalidatePath("/", "layout");
  return toActionState(result);
}

export async function confirmEmailChangeAction(token: string): Promise<ActionState> {
  return confirm((userId) => confirmEmailChange(userId, linkToken(token)));
}

export async function refuseEmailChangeAction(token: string): Promise<ActionState> {
  return toActionState(await refuseEmailChange(linkToken(token)));
}

export async function confirmStaffVerificationAction(token: string): Promise<ActionState> {
  return confirm((userId) => confirmStaffVerification(userId, linkToken(token)));
}

export async function refuseStaffVerificationAction(token: string): Promise<ActionState> {
  return toActionState(await refuseStaffVerification(linkToken(token)));
}
