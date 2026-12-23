import type { MessageResponse } from "@aresocial/shared/api";
import { ModerationItemParamsSchema, PinBodySchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { setPostPinned } from "@/lib/services/moderation";

/** Pins (`{ pinned: true }`) or unpins a post (#270). Sets rather than toggles. Needs "manage posts". */
export const PUT = withApi(
  { auth: "required", params: ModerationItemParamsSchema, body: PinBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(await setPostPinned(viewerId, params.id, community.id, body.pinned));
  }
);
