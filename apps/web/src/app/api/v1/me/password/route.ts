import type { OnboardingResponse, PasswordChangedResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { signAccessToken } from "@/lib/mobile-auth/tokens";
import { setInitialPassword } from "@/lib/services/account";
import { changePassword } from "@/lib/services/settings";
import { currentOnboarding } from "@/lib/services/users";

/** Sets the first real password on an account that must set one (#170). Body: password, confirm. */
export const POST = withApi(
  { auth: "required", allowIncompleteOnboarding: true, body: JsonObjectSchema },
  async ({ viewerId, body }): Promise<ApiResult<OnboardingResponse>> => {
    const result = await setInitialPassword(viewerId, { password: body.password, confirm: body.confirm });
    if (!result.ok) return result;
    const onboarding = await currentOnboarding(viewerId);
    return onboarding ? apiOk({ onboarding }) : apiFail("UNAUTHORIZED", "You have been signed out. Please sign in again.");
  }
);

/**
 * Changes the password from Settings (#269). Body: currentPassword,
 * password, confirm. Every other web and mobile session ends; this phone
 * stays signed in with the returned access token, and its refresh token
 * keeps working.
 */
export const PUT = withApi(
  { auth: "required", body: JsonObjectSchema },
  async ({ viewer, body }): Promise<ApiResult<PasswordChangedResponse>> => {
    const result = await changePassword(
      viewer.userId,
      { currentPassword: body.currentPassword, password: body.password, confirm: body.confirm },
      { mobileSessionId: viewer.sessionId }
    );
    if (!result.ok) return result;
    const access = await signAccessToken({
      userId: viewer.userId,
      sessionId: viewer.sessionId,
      sessionVersion: result.data.sessionVersion,
    });
    return apiOk({
      message: "Password changed. Other devices were signed out.",
      accessToken: access.token,
      accessTokenExpiresAt: access.expiresAt.toISOString(),
    });
  }
);
