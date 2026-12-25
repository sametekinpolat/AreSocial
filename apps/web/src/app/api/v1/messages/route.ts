import type { SendMessageResponse } from "@aresocial/shared/api";
import { SendMessageSchema } from "@aresocial/shared/validations/messages";
import type { ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { sendMessage } from "@/lib/services/messages";

/**
 * `POST /api/v1/messages` (#59): `{ to, body, clientKey? }`, a message to someone,
 * starting the conversation if there is none. Follows their "Who can
 * message me" setting, blocks and the spam limits.
 */
export const POST = withApi(
  { auth: "required", limit: "message", body: SendMessageSchema, okStatus: 201 },
  ({ viewerId, body }): Promise<ApiResult<SendMessageResponse>> => sendMessage(viewerId, body.to, body.body, body.clientKey)
);
