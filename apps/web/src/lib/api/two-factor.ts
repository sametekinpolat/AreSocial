import type { TwoFactorChangedResponse } from "@aresocial/shared/api";
import type { MobileAuth } from "@/lib/services/mobile-auth";
import { signAccessToken } from "@/lib/mobile-auth/tokens";
import type { TwoFactorChanged } from "@/lib/services/two-factor";
import type { CurrentSession } from "@/lib/services/sessions";

/** The phone making a 2FA change: it stays signed in, and its "This wasn't me" link goes in the email. */
export const actingPhone = (viewer: MobileAuth): CurrentSession => ({ kind: "mobile", id: viewer.sessionId });

/**
 * The answer to a 2FA change. When the change ended the other sessions,
 * this phone moved to the new sessionVersion: it gets an access token for
 * it, as after a password change (#299).
 */
export async function twoFactorChangedResponse(viewer: MobileAuth, changed: TwoFactorChanged): Promise<TwoFactorChangedResponse> {
  const base = { message: changed.message, ...(changed.recoveryCodes ? { recoveryCodes: changed.recoveryCodes } : {}) };
  if (changed.sessionVersion === undefined) return base;
  const access = await signAccessToken({ userId: viewer.userId, sessionId: viewer.sessionId, sessionVersion: changed.sessionVersion });
  return { ...base, accessToken: access.token, accessTokenExpiresAt: access.expiresAt.toISOString() };
}
