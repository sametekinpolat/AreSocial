import type { MessageResponse } from "@aresocial/shared/api";
import type { ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { CommunityParamsSchema, RuleBodySchema } from "@aresocial/shared/validations/api";
import { addRule } from "@/lib/services/communities";

/** Adds a rule at the end of the list (#271). Needs "edit rules". */
export const POST = withApi(
  { auth: "required", params: CommunityParamsSchema, body: RuleBodySchema, okStatus: 201 },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(
      await addRule(viewerId, {
        communityId: community.id,
        communityName: community.name,
        title: body.title,
        description: body.description || undefined,
      })
    );
  }
);
