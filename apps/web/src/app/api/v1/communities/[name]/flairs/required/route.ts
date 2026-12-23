import type { MessageResponse } from "@aresocial/shared/api";
import type { ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { CommunityParamsSchema } from "@aresocial/shared/validations/api";
import { FlairRequiredBodySchema } from "@aresocial/shared/validations/flair";
import { setFlairRequired } from "@/lib/services/flairs";

/** Makes a flair required (`{ required: true }`) or optional for new posts (#320). Needs "manage settings". */
export const PUT = withApi(
  { auth: "required", params: CommunityParamsSchema, body: FlairRequiredBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(await setFlairRequired(viewerId, community.id, body.required));
  }
);
