import type { MessageResponse } from "@aresocial/shared/api";
import { ModerationItemParamsSchema } from "@aresocial/shared/validations/api";
import { SetPostFlairBodySchema } from "@aresocial/shared/validations/flair";
import type { ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { setPostFlair } from "@/lib/services/flairs";

/** Sets any post's flair (`{ flairId }`, null removes it) as a moderator (#320). Logged. Needs "manage posts". */
export const PUT = withApi(
  { auth: "required", params: ModerationItemParamsSchema, body: SetPostFlairBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(await setPostFlair(viewerId, params.id, community.id, body.flairId));
  }
);
