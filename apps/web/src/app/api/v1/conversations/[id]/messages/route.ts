import type { SendMessageResponse } from "@aresocial/shared/api";
import { ConversationParamsSchema, ReplySchema } from "@aresocial/shared/validations/messages";
import type { ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { replyInConversation } from "@/lib/services/messages";

/** `POST /api/v1/conversations/{id}/messages` (#59): `{ body, clientKey? }`, a reply in a conversation you're in. */
export const POST = withApi(
  { auth: "required", limit: "message", params: ConversationParamsSchema, body: ReplySchema, okStatus: 201 },
  ({ viewerId, params, body }): Promise<ApiResult<SendMessageResponse>> =>
    replyInConversation(viewerId, params.id, body.body, body.clientKey)
);
