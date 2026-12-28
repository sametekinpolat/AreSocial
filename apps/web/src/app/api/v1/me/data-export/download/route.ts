import type { DataExportDownloadResponse } from "@aresocial/shared/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getDataExportDownloadUrl } from "@/lib/services/data-export";

/** A short-lived link to your newest ready data export (#157, #269). Open it at once; don't store it. Works while deletion is pending (#469). */
export const GET = withApi({ auth: "required", allowPendingDeletion: true }, async ({ viewerId }): Promise<ApiResult<DataExportDownloadResponse>> => {
  const result = await getDataExportDownloadUrl(viewerId);
  return result.ok ? apiOk({ url: result.data.url }) : result;
});
