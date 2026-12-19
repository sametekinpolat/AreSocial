import type { PushSettingsResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getPushSettings, registerPushToken, unregisterPushToken } from "@/lib/services/push";

/** Push notifications on this phone (#273): whether it's registered and which types it mutes. */
export const GET = withApi({ auth: "required" }, async ({ viewer }): Promise<ApiResult<PushSettingsResponse>> =>
  apiOk(await getPushSettings(viewer.sessionId))
);

/**
 * Registers this phone's Expo push token, with the types it mutes. The app
 * sends it on every launch and whenever Expo hands it a new token. Ending
 * the session (sign-out, Devices, password change) removes it.
 */
export const POST = withApi(
  { auth: "required", body: JsonObjectSchema },
  async ({ viewer, body }): Promise<ApiResult<PushSettingsResponse>> => {
    const result = await registerPushToken(viewer.sessionId, { token: body.token, mutedTypes: body.mutedTypes });
    return result.ok ? apiOk(result.data) : result;
  }
);

/** Stops pushes to this phone, e.g. when the user turns them off. */
export const DELETE = withApi({ auth: "required", okStatus: 204 }, async ({ viewer }): Promise<ApiResult<void>> => {
  await unregisterPushToken(viewer.sessionId);
  return apiOk(undefined);
});
