import type { ReportedMessageContext } from "@aresocial/shared/api";
import { PlatformReportParamsSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getReportedMessageContext } from "@/lib/services/messages";

/**
 * Opens a reported message with the ones around it (#464), for global
 * moderators. A POST because every call is written to the evidence access
 * log: a GET could be repeated by a refresh and add openings that never were.
 */
export const POST = withApi(
  { auth: "required", params: PlatformReportParamsSchema },
  async ({ viewerId, params }): Promise<ApiResult<ReportedMessageContext>> => {
    const result = await getReportedMessageContext(viewerId, params.id);
    return result.ok ? apiOk(result.data) : result;
  }
);
