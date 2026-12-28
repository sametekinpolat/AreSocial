import type { MessageResponse } from "@aresocial/shared/api";
import type { ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { CommunityParamsSchema } from "@aresocial/shared/validations/api";
import { FlairOrderBodySchema } from "@aresocial/shared/validations/flair";
import { reorderFlairs } from "@/lib/services/flairs";

/** Puts the flairs in the order given, first flair first (#320). `CONFLICT` unless it lists every flair exactly once (#381). Needs "manage settings". */
export const PUT = withApi(
  { auth: "required", params: CommunityParamsSchema, body: FlairOrderBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(await reorderFlairs(viewerId, community.id, body.ids));
  }
);
