import type { CommunityFlairsResponse, MessageResponse } from "@aresocial/shared/api";
import { CommunityParamsSchema } from "@aresocial/shared/validations/api";
import { CreateFlairBodySchema } from "@aresocial/shared/validations/flair";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { getCommunityId } from "@/lib/services/communities";
import { createFlair, getComposerFlairs } from "@/lib/services/flairs";

/** The flairs an author can pick in this community, and whether one is required (#320). */
export const GET = withApi(
  { auth: "optional", params: CommunityParamsSchema },
  async ({ params }): Promise<ApiResult<CommunityFlairsResponse>> => {
    const communityId = await getCommunityId(params.name);
    if (!communityId) return apiFail("NOT_FOUND", "This community doesn't exist.");
    return apiOk(await getComposerFlairs(communityId));
  }
);

/** Adds a flair at the end of the list (#320). Needs "manage settings". */
export const POST = withApi(
  { auth: "required", params: CommunityParamsSchema, body: CreateFlairBodySchema, okStatus: 201 },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(await createFlair(viewerId, community.id, body));
  }
);
