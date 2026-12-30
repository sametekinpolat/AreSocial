import type { ModerationCommentsResponse } from "@aresocial/shared/api";
import { CommunityParamsSchema, ModerationCommentsQuerySchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { getModeratedComments } from "@/lib/services/moderated-content";

/** The community's comments (#463), newest first, a page at a time. Needs "manage posts". */
export const GET = withApi(
  { auth: "required", params: CommunityParamsSchema, query: ModerationCommentsQuerySchema },
  async ({ viewerId, params, query }): Promise<ApiResult<ModerationCommentsResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return getModeratedComments(viewerId, community.id, query.cursor);
  }
);
