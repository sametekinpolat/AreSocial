import type { MessageResponse } from "@aresocial/shared/api";
import type { ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { CommunityParamsSchema, RuleOrderBodySchema } from "@aresocial/shared/validations/api";
import { reorderRules } from "@/lib/services/communities";

/** Puts the rules in the order given, first rule first (#271). `CONFLICT` unless it lists every rule exactly once (#381). Needs "edit rules". */
export const PUT = withApi(
  { auth: "required", params: CommunityParamsSchema, body: RuleOrderBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(await reorderRules(viewerId, community.id, body.ids));
  }
);
