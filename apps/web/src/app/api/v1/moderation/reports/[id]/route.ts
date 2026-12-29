import type { MessageResponse } from "@aresocial/shared/api";
import { PlatformDecisionBodySchema, PlatformReportParamsSchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { asMessage } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { reviewPlatformReport } from "@/lib/services/reports";

/**
 * A global moderator's decision on a site-wide report (#464), like the web's
 * Remove, Resolve and Dismiss. Reports about yourself are refused.
 */
export const POST = withApi(
  { auth: "required", params: PlatformReportParamsSchema, body: PlatformDecisionBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> =>
    asMessage(await reviewPlatformReport(viewerId, params.id, body.decision, body.decision === "remove" ? body.reason : undefined))
);
