import type { MessageResponse } from "@aresocial/shared/api";
import type { ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { CommunityFlairParamsSchema } from "@aresocial/shared/validations/api";
import { UpdateFlairBodySchema } from "@aresocial/shared/validations/flair";
import { deleteFlair, updateFlair } from "@/lib/services/flairs";

/** Renames, recolours, retires (`active: false`) or brings back a flair (#320). Needs "manage settings". */
export const PATCH = withApi(
  { auth: "required", params: CommunityFlairParamsSchema, body: UpdateFlairBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(await updateFlair(viewerId, community.id, params.id, body));
  }
);

/** Deletes a flair no post uses (#320); one in use can only be retired. Needs "manage settings". */
export const DELETE = withApi(
  { auth: "required", params: CommunityFlairParamsSchema },
  async ({ viewerId, params }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(await deleteFlair(viewerId, community.id, params.id));
  }
);
