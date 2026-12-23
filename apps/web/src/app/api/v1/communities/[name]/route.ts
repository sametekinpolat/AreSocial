import type { CommunityResponse, MessageResponse } from "@aresocial/shared/api";
import { CommunityParamsSchema, DeleteCommunityBodySchema } from "@aresocial/shared/validations/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { deleteCommunity } from "@/lib/services/moderation";
import { getCommunityOverview } from "@/lib/services/communities";
import { getUpcomingEvents } from "@/lib/services/events";

/** A community's header, rules, moderators, upcoming events and the viewer's role (#161). Posts: `/posts`. */
export const GET = withApi(
  { auth: "optional", params: CommunityParamsSchema },
  async ({ viewerId, params }): Promise<ApiResult<CommunityResponse>> => {
    const overview = await getCommunityOverview(params.name, viewerId);
    if (!overview) return apiFail("NOT_FOUND", "This community doesn't exist.");
    const events = await getUpcomingEvents(overview.community.id, viewerId);
    return apiOk({ ...overview, events });
  }
);

/**
 * Deletes the community: hides it with all its posts, comments and events
 * (#271, #399). The owner only, with the name typed again as `confirmName`, like the web.
 */
export const DELETE = withApi(
  { auth: "required", params: CommunityParamsSchema, body: DeleteCommunityBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    if (body.confirmName.trim() !== community.name) return apiFail("INVALID", `Type ${community.name} to confirm.`);
    return asMessage(await deleteCommunity(viewerId, community.id));
  }
);
