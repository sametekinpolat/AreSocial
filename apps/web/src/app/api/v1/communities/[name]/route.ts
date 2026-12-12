import type { CommunityResponse } from "@aresocial/shared/api";
import { CommunityParamsSchema } from "@aresocial/shared/validations/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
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
