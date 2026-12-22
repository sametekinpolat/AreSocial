import { CommunityParamsSchema, CommunityPostsQuerySchema } from "@aresocial/shared/validations/api";
import { apiFail } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getCommunityId } from "@/lib/services/communities";
import { getCommunityPostsPage } from "@/lib/services/posts";

/** A community's posts in `?sort=` order (new, top, controversial), one batch at a time (#161); `?flair=` keeps one flair's (#320). */
export const GET = withApi(
  { auth: "optional", params: CommunityParamsSchema, query: CommunityPostsQuerySchema },
  async ({ viewerId, params, query }) => {
    const communityId = await getCommunityId(params.name);
    if (!communityId) return apiFail("NOT_FOUND", "This community doesn't exist.");
    return getCommunityPostsPage(communityId, query.sort, viewerId, query.cursor, query.flair);
  }
);
