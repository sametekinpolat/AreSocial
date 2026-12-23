"use server";

import { auth } from "@/auth";
import { fail, type ServiceResult } from "@/lib/services/result";
import {
  cancelTwoFactorResetAsModerator,
  lookUpAccount,
  requestTwoFactorReset,
  type ModeratedAccount,
} from "@/lib/services/two-factor";

/** /moderation/accounts (#349). Every service checks that the caller is a global moderator; these only add the session. */

async function asModerator<T>(run: (moderatorId: string) => Promise<ServiceResult<T>>): Promise<ServiceResult<T>> {
  const session = await auth();
  return session?.user?.id ? run(session.user.id) : fail("FORBIDDEN", "You must be logged in.");
}

export async function lookUpAccountAction(username: string): Promise<ServiceResult<ModeratedAccount>> {
  return asModerator((id) => lookUpAccount(id, username));
}

export async function requestTwoFactorResetAction(userId: string, note: string): Promise<ServiceResult<{ takesEffectAt: string }>> {
  return asModerator((id) => requestTwoFactorReset(id, userId, note));
}

export async function cancelTwoFactorResetAction(userId: string): Promise<ServiceResult> {
  return asModerator((id) => cancelTwoFactorResetAsModerator(id, userId));
}
