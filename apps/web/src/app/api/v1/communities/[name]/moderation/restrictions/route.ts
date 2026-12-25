import type { MessageResponse } from "@aresocial/shared/api";
import { CommunityParamsSchema, RestrictionBodySchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { restrictUser } from "@/lib/services/moderation";

/**
 * Mutes or bans someone by username (#270), like the web's Bans & mutes tab:
 * `{ username, type: "MUTE" | "BAN", reason?, days? }`. A mute without `days`
 * lasts until lifted; a ban is permanent. Needs "restrict users".
 */
export const POST = withApi(
  { auth: "required", params: CommunityParamsSchema, body: RestrictionBodySchema, okStatus: 201 },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(
      await restrictUser(viewerId, {
        targetUsername: body.username,
        communityId: community.id,
        type: body.type,
        reason: body.reason,
        days: body.days,
      })
    );
  }
);
