import type { CommunitiesResponse, CommunitySearchResponse, CreateCommunityResponse } from "@aresocial/shared/api";
import { CommunitiesQuerySchema, JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { createCommunity, listCommunitiesPage, listJoinedCommunities } from "@/lib/services/communities";
import { searchCommunities } from "@/lib/services/community-search";

/**
 * The community directory (#163), newest or most members first (`?sort=new|popular`),
 * 60 at a time with `?cursor=` (#207), with the viewer's membership. With
 * `?q=` it searches every community instead (#421), and with `?joined=true`
 * it lists every community the viewer is in (#426).
 */
export const GET = withApi(
  { auth: "optional", query: CommunitiesQuerySchema },
  async ({ viewerId, query, ip }): Promise<ApiResult<CommunitiesResponse | CommunitySearchResponse>> => {
    if (query.q !== undefined) {
      const found = await searchCommunities(query.q, { viewerId, ip });
      return found.ok ? apiOk({ ...found.data, nextCursor: null }) : found;
    }
    if (query.joined) {
      if (!viewerId) return apiFail("UNAUTHORIZED", "Log in to see your communities.");
      return apiOk({ communities: await listJoinedCommunities(viewerId), nextCursor: null });
    }
    const page = await listCommunitiesPage(viewerId, query.sort, query.cursor);
    if (!page.ok) return page;
    return apiOk({ communities: page.data.items, nextCursor: page.data.nextCursor });
  }
);

/**
 * Creates a community (#163). Body: `name`, optional `description` and
 * `isNsfw` (`CreateCommunitySchema`). The creator becomes its owner, first
 * member and moderator. `CONFLICT` if the name is taken.
 */
export const POST = withApi(
  { auth: "required", limit: "community", body: JsonObjectSchema, okStatus: 201 },
  async ({ viewerId, body }): Promise<ApiResult<CreateCommunityResponse>> =>
    createCommunity(viewerId, { name: body.name, description: body.description, isNsfw: body.isNsfw ?? false })
);
