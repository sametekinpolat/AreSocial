import type { NotificationsResponse } from "@aresocial/shared/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { countUnreadNotifications, listNotifications } from "@/lib/services/notifications";

/**
 * Your latest notifications, newest first, and the unread count (#163), the
 * same list as the web's: replies, mentions, invites and events, without
 * anything from or about someone blocked either way. `href` is the web's
 * path; the app maps it to a screen (#425).
 */
export const GET = withApi({ auth: "required" }, async ({ viewerId }): Promise<ApiResult<NotificationsResponse>> => {
  const [items, unread] = await Promise.all([listNotifications(viewerId), countUnreadNotifications(viewerId)]);
  return apiOk({ items, unread });
});
