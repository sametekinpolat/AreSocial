import type { NotificationsResponse } from "@aresocial/shared/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { countUnreadNotifications, listNotifications } from "@/lib/services/notifications";

/**
 * Your latest notifications, newest first, and the unread count (#163), the
 * same list as the web's: replies, mentions, invites and events, without
 * anything from or about someone blocked either way. The web-only `href`
 * is left out: the app opens posts and communities by id and name.
 */
export const GET = withApi({ auth: "required" }, async ({ viewerId }): Promise<ApiResult<NotificationsResponse>> => {
  const [list, unread] = await Promise.all([listNotifications(viewerId), countUnreadNotifications(viewerId)]);
  const items = list.map((n) => {
    const { href, ...rest } = n;
    void href;
    return rest;
  });
  return apiOk({ items, unread });
});
