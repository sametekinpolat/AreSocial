import type { DeviceSessionsResponse } from "@aresocial/shared/sessions";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { listSessions } from "@/lib/services/sessions";

/**
 * Settings → Devices (#266): every browser and phone signed in to the
 * account, with where each was last used from. This phone is `current`.
 */
export const GET = withApi({ auth: "required" }, async ({ viewer }): Promise<ApiResult<DeviceSessionsResponse>> =>
  apiOk({ sessions: await listSessions(viewer.userId, { kind: "mobile", id: viewer.sessionId }) })
);
