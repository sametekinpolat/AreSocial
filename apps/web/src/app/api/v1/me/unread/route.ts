import type { UnreadCounts } from "@aresocial/shared/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { unreadCounts } from "@/lib/realtime/stream";

/**
 * `GET /api/v1/me/unread` (#59): unread conversations and notifications.
 * The stream sends these as they change; this is the app's check every 60 s
 * while the stream can't connect.
 */
export const GET = withApi(
  { auth: "required" },
  async ({ viewerId }): Promise<ApiResult<UnreadCounts>> => apiOk(await unreadCounts(viewerId))
);
