import type { MessageResponse } from "@aresocial/shared/api";
import { ModerationItemParamsSchema, RemovalBodySchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { removeComment } from "@/lib/services/moderation";

/** Removes a comment from the community (#270), with an optional reason for the mod log. Needs "manage posts". */
export const POST = withApi(
  { auth: "required", params: ModerationItemParamsSchema, body: RemovalBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(await removeComment(viewerId, params.id, community.id, body.reason));
  }
);
