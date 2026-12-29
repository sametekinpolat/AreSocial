import type { ModerationPostsResponse } from "@aresocial/shared/api";
import { CommunityParamsSchema, ModerationPostsQuerySchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { getModeratedPosts } from "@/lib/services/moderated-content";

/** The community's posts, or its pinned ones (#463), newest first, a page at a time. Needs "manage posts". */
export const GET = withApi(
  { auth: "required", params: CommunityParamsSchema, query: ModerationPostsQuerySchema },
  async ({ viewerId, params, query }): Promise<ApiResult<ModerationPostsResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return getModeratedPosts(viewerId, community.id, query);
  }
);
