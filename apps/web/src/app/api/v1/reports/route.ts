import type { ReportResponse } from "@aresocial/shared/api";
import type { ReportInput } from "@aresocial/shared/validations/report";
import { ReportBodySchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { createReport } from "@/lib/services/reports";
import { reportTarget } from "@/lib/api/report-target";

/**
 * Reports a post, comment or user (#113, #163), the same as the web's report
 * form: `{ kind, id, category, ruleId?, detail?, note? }`. The service checks
 * the report and has its own per-user rate limit. Reporting the same thing
 * again while the first report is open is a 200 with `duplicate: true`.
 */
export const POST = withApi(
  { auth: "required", body: ReportBodySchema, okStatus: 201 },
  async ({ viewerId, body }): Promise<ApiResult<ReportResponse>> => {
    const { kind, id, ...input } = body;
    const result = await createReport(viewerId, reportTarget({ kind, id }), input as ReportInput);
    return result.ok ? apiOk({ message: result.message, duplicate: result.data.duplicate }) : result;
  }
);
