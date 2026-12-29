import type { ModerationRemovedComment, Page } from "@aresocial/shared/api";
import { CommunityParamsSchema, ModerationRemovedQuerySchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { getRemovedComments } from "@/lib/services/removed-content";

/** The comments moderators removed (#454), latest first, a page at a time. Needs "manage posts". */
export const GET = withApi(
  { auth: "required", params: CommunityParamsSchema, query: ModerationRemovedQuerySchema },
  async ({ viewerId, params, query }): Promise<ApiResult<Page<ModerationRemovedComment>>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return getRemovedComments(viewerId, community.id, query.cursor);
  }
);
