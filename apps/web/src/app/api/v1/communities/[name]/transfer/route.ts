import type { MessageResponse } from "@aresocial/shared/api";
import type { ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { CommunityParamsSchema, TransferBodySchema } from "@aresocial/shared/validations/api";
import { transferOwnership } from "@/lib/services/moderation";

/** Hands the community to another member (#271). The current owner only. */
export const POST = withApi(
  { auth: "required", params: CommunityParamsSchema, body: TransferBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(await transferOwnership(viewerId, community.id, body.username));
  }
);
