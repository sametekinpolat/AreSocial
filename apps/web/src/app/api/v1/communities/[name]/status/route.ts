import type { MessageResponse } from "@aresocial/shared/api";
import type { ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { CommunityParamsSchema, CommunityStatusBodySchema } from "@aresocial/shared/validations/api";
import { setCommunityOpen } from "@/lib/services/moderation";

/**
 * Closes (`{ closed: true, reason? }`) or reopens a community (#271). A
 * closed community stays readable, but nothing new can be added. Owners and
 * global moderators only; after a closure by a global moderator the owner
 * can't reopen it (#408).
 */
export const PUT = withApi(
  { auth: "required", params: CommunityParamsSchema, body: CommunityStatusBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(await setCommunityOpen(viewerId, community.id, !body.closed, body.closed ? body.reason : undefined));
  }
);
