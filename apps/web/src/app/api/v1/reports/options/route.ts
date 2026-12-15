import { ReportOptionsQuerySchema } from "@aresocial/shared/validations/api";
import { reportTarget } from "@/lib/api/report-target";
import { withApi } from "@/lib/api/with-api";
import { getReportOptions } from "@/lib/services/reports";

/**
 * What the report form can offer for a post, comment or user (#163): the
 * community whose rules can be picked, or `null`. Your own content is
 * refused with the web's message, so the app can say so before the form.
 */
export const GET = withApi({ auth: "required", query: ReportOptionsQuerySchema }, ({ viewerId, query }) =>
  getReportOptions(viewerId, reportTarget(query))
);
