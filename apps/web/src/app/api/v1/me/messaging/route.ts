import type { MessagingSettingsResponse } from "@aresocial/shared/api";
import { WhoCanMessageSchema } from "@aresocial/shared/validations/messages";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getMessagingSettings, setWhoCanMessage } from "@/lib/services/messages";

/** `GET /api/v1/me/messaging` (#59): Settings → Privacy → Who can message me. */
export const GET = withApi(
  { auth: "required" },
  async ({ viewerId }): Promise<ApiResult<MessagingSettingsResponse>> => apiOk(await getMessagingSettings(viewerId))
);

/** `PUT /api/v1/me/messaging`: `{ whoCanMessage }`. Only who can start a conversation; existing ones carry on. */
export const PUT = withApi(
  { auth: "required", body: WhoCanMessageSchema },
  ({ viewerId, body }): Promise<ApiResult<MessagingSettingsResponse>> => setWhoCanMessage(viewerId, body)
);
