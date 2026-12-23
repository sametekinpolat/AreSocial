import type { MessageResponse } from "@aresocial/shared/api";
import { ModerationItemParamsSchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { revokeRestriction } from "@/lib/services/moderation";

/** Lifts a mute or ban (#270). Needs "restrict users". */
export const DELETE = withApi(
  { auth: "required", params: ModerationItemParamsSchema },
  async ({ viewerId, params }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(await revokeRestriction(viewerId, params.id, community.id));
  }
);
