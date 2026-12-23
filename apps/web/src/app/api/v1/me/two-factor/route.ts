import type { TwoFactorChangedResponse, TwoFactorStatus } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { actingPhone, twoFactorChangedResponse } from "@/lib/api/two-factor";
import { disableTwoFactor, getTwoFactorStatus } from "@/lib/services/two-factor";

/** Two-factor authentication in Settings (#348): methods, recovery codes left, the moderator rule and a pending reset. */
export const GET = withApi({ auth: "required" }, async ({ viewerId }): Promise<ApiResult<TwoFactorStatus>> => {
  const status = await getTwoFactorStatus(viewerId);
  return status ? apiOk(status) : apiFail("NOT_FOUND", "Account not found.");
});

/**
 * Turns two-factor authentication off. Body: password, code (or a recovery
 * code). Every other device is signed out; this phone gets a new access token.
 */
export const DELETE = withApi(
  { auth: "required", body: JsonObjectSchema },
  async ({ viewer, body }): Promise<ApiResult<TwoFactorChangedResponse>> => {
    const result = await disableTwoFactor(viewer.userId, body, actingPhone(viewer));
    return result.ok ? apiOk(await twoFactorChangedResponse(viewer, result.data)) : result;
  }
);
