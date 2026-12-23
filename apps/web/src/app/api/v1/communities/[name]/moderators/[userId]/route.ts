import type { MessageResponse } from "@aresocial/shared/api";
import type { ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { CommunityModeratorParamsSchema, ModeratorPermissionsBodySchema } from "@aresocial/shared/validations/api";
import { removeModerator, updateModeratorPermissions } from "@/lib/services/moderation";

/** Changes what a moderator may do (#271). Owners and global moderators only. */
export const PATCH = withApi(
  { auth: "required", params: CommunityModeratorParamsSchema, body: ModeratorPermissionsBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(await updateModeratorPermissions(viewerId, params.userId, community.id, body.permissions));
  }
);

/** Removes someone from the team (#271); the owner can't be removed. Owners and global moderators only. */
export const DELETE = withApi(
  { auth: "required", params: CommunityModeratorParamsSchema },
  async ({ viewerId, params }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(await removeModerator(viewerId, params.userId, community.id));
  }
);
