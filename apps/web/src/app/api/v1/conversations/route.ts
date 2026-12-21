import type { InboxResponse } from "@aresocial/shared/api";
import { PageQuerySchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { listConversations } from "@/lib/services/messages";

/**
 * `GET /api/v1/conversations?cursor=` (#59): the inbox, newest first, a page
 * at a time. Conversations with someone you blocked are left out.
 */
export const GET = withApi(
  { auth: "required", query: PageQuerySchema },
  ({ viewerId, query }): Promise<ApiResult<InboxResponse>> => listConversations(viewerId, query.cursor)
);
