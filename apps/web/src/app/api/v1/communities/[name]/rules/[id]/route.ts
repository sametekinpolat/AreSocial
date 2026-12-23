import type { MessageResponse } from "@aresocial/shared/api";
import type { ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { CommunityRuleParamsSchema, RuleBodySchema } from "@aresocial/shared/validations/api";
import { deleteRule, updateRule } from "@/lib/services/moderation";

/** Changes a rule's title and description (#271). Needs "edit rules". */
export const PATCH = withApi(
  { auth: "required", params: CommunityRuleParamsSchema, body: RuleBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(await updateRule(viewerId, params.id, community.id, body));
  }
);

/** Deletes a rule (#271). Needs "edit rules". */
export const DELETE = withApi(
  { auth: "required", params: CommunityRuleParamsSchema },
  async ({ viewerId, params }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(await deleteRule(viewerId, params.id, community.id));
  }
);
