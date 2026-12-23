import type { ConversationResponse } from "@aresocial/shared/api";
import { PageQuerySchema } from "@aresocial/shared/validations/api";
import { ConversationParamsSchema } from "@aresocial/shared/validations/messages";
import type { ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getConversation } from "@/lib/services/messages";

/**
 * `GET /api/v1/conversations/{id}?cursor=` (#59): a page of messages, oldest
 * first; `nextCursor` loads older ones. Only the two people in it can read
 * it: anyone else gets a 404.
 */
export const GET = withApi(
  { auth: "required", params: ConversationParamsSchema, query: PageQuerySchema },
  ({ viewerId, params, query }): Promise<ApiResult<ConversationResponse>> =>
    getConversation(viewerId, params.id, query.cursor)
);
