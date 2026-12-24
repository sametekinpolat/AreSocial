import type { ModerationReportsResponse } from "@aresocial/shared/api";
import { CommunityParamsSchema, ModerationReportsQuerySchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { getCommunityReports } from "@/lib/services/moderation";

/** A community's reports of one status, a page at a time (#410), with the queue's counts. Its moderators only. */
export const GET = withApi(
  { auth: "required", params: CommunityParamsSchema, query: ModerationReportsQuerySchema },
  async ({ viewerId, params, query }): Promise<ApiResult<ModerationReportsResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    const result = await getCommunityReports(viewerId, community.id, query);
    if (!result.ok) return result;
    return apiOk({ ...result.data, items: result.data.items.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })) });
  }
);
