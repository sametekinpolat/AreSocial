import type { CommunitiesResponse, CreateCommunityResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { createCommunity, listCommunities } from "@/lib/services/communities";

/** The community directory (#163): the 60 newest, like the web's, with the viewer's membership. */
export const GET = withApi({ auth: "optional" }, async ({ viewerId }): Promise<ApiResult<CommunitiesResponse>> => {
  const { communities, joinedIds } = await listCommunities(viewerId);
  const joined = new Set(joinedIds);
  return apiOk({
    communities: communities.map(({ ownerId, ...c }) => ({
      ...c,
      isMember: joined.has(c.id),
      isOwner: viewerId !== null && ownerId === viewerId,
    })),
  });
});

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
