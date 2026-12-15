import type { MessageResponse } from "@aresocial/shared/api";
import { CommunityParamsSchema, InviteBodySchema } from "@aresocial/shared/validations/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getCommunityIdByName, sendInvite } from "@/lib/services/communities";
import { normalizeUsername } from "@/lib/username";

/**
 * Invites someone to a community by username (#163). Same rules as the web:
 * only members can invite; `CONFLICT` if they're a member or already invited.
 * The invitee gets a notification.
 */
export const POST = withApi(
  { auth: "required", limit: "invite", params: CommunityParamsSchema, body: InviteBodySchema, okStatus: 201 },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> => {
    const community = await getCommunityIdByName(params.name);
    if (!community) return apiFail("NOT_FOUND", "This community doesn't exist.");
    const result = await sendInvite(viewerId, {
      communityId: community.id,
      communityName: community.name,
      inviteeUsername: normalizeUsername(body.username),
    });
    return result.ok ? apiOk({ message: result.message }) : result;
  }
);
