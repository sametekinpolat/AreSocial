import type { CommunitiesResponse, CreateCommunityResponse } from "@aresocial/shared/api";
import { CommunitiesQuerySchema, JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { createCommunity, listCommunitiesPage } from "@/lib/services/communities";

/**
 * The community directory (#163), newest or most members first (`?sort=new|popular`),
 * 60 at a time with `?cursor=` (#207), with the viewer's membership.
 */
export const GET = withApi(
  { auth: "optional", query: CommunitiesQuerySchema },
  async ({ viewerId, query }): Promise<ApiResult<CommunitiesResponse>> => {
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
