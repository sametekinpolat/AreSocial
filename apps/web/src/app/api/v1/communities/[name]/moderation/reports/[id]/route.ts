import type { MessageResponse } from "@aresocial/shared/api";
import { ModerationItemParamsSchema, ReportDecisionBodySchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { resolveReportWithAction, reviewReport } from "@/lib/services/moderation";

/**
 * Decides a pending report (#270), like the web's Resolve and Dismiss.
 * `{ decision: "dismiss" }`, or `{ decision: "resolve", action, reason? }`
 * where `action` is none, mute_1d, mute_2d, mute_7d or ban. Resolving
 * removes the reported post or comment. Reports about yourself are refused.
 */
export const POST = withApi(
  { auth: "required", params: ModerationItemParamsSchema, body: ReportDecisionBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    if (body.decision === "dismiss") return asMessage(await reviewReport(viewerId, params.id, community.id, "dismiss"));
    return asMessage(await resolveReportWithAction(viewerId, params.id, community.id, body.action, body.reason));
  }
);
