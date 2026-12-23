import type { MessageResponse } from "@aresocial/shared/api";
import type { ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { AddModeratorBodySchema, CommunityParamsSchema } from "@aresocial/shared/validations/api";
import { assignModerator } from "@/lib/services/moderation";

/**
 * Adds a member to the moderator team with the given permissions (#271).
 * Owners and global moderators only; the user must have joined.
 */
export const POST = withApi(
  { auth: "required", params: CommunityParamsSchema, body: AddModeratorBodySchema, okStatus: 201 },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(await assignModerator(viewerId, body.username, community.id, body.permissions));
  }
);
