import { ConversationParamsSchema } from "@aresocial/shared/validations/messages";
import type { ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { markConversationRead } from "@/lib/services/messages";

/** `PUT /api/v1/conversations/{id}/read` (#59): everything in it is read, with its notification. */
export const PUT = withApi(
  { auth: "required", params: ConversationParamsSchema, okStatus: 204 },
  ({ viewerId, params }): Promise<ApiResult<undefined>> => markConversationRead(viewerId, params.id)
);
