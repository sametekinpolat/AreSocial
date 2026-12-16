import type { DataExportResponse, MessageResponse } from "@aresocial/shared/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getDataExportState, requestDataExport } from "@/lib/services/data-export";

const iso = (date: Date | null) => date?.toISOString() ?? null;

/**
 * "Download your data" (#157, #269), as on the web's Settings → Privacy.
 *
 * - `GET`: the newest request and when a new one is allowed.
 * - `POST`: asks for a new copy (once per waiting period). The worker builds
 *   it and emails the account when it's ready.
 */
export const GET = withApi({ auth: "required" }, async ({ viewerId }): Promise<ApiResult<DataExportResponse>> => {
  const { latest, nextRequestAt } = await getDataExportState(viewerId);
  return apiOk({
    latest: latest && {
      status: latest.status,
      requestedAt: latest.requestedAt.toISOString(),
      readyAt: iso(latest.readyAt),
      expiresAt: iso(latest.expiresAt),
      sizeBytes: latest.sizeBytes,
      failureReason: latest.failureReason,
    },
    nextRequestAt: iso(nextRequestAt),
  });
});

export const POST = withApi(
  { auth: "required", okStatus: 202 },
  async ({ viewerId }): Promise<ApiResult<MessageResponse>> => {
    const result = await requestDataExport(viewerId);
    return result.ok ? apiOk({ message: result.message }) : result;
  }
);
