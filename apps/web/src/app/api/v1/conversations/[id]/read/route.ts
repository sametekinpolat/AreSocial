import { ConversationParamsSchema, ReadQuerySchema } from "@aresocial/shared/validations/messages";
import type { ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { markConversationRead } from "@/lib/services/messages";

/**
 * `PUT /api/v1/conversations/{id}/read?upTo=` (#59): marks it read up to that
 * message, or all of it without `upTo`, with its notification.
 */
export const PUT = withApi(
  { auth: "required", params: ConversationParamsSchema, query: ReadQuerySchema, okStatus: 204 },
  ({ viewerId, params, query }): Promise<ApiResult<undefined>> => markConversationRead(viewerId, params.id, query.upTo)
);
