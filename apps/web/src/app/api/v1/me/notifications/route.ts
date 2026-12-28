import { NotificationsQuerySchema } from "@aresocial/shared/validations/api";
import { withApi } from "@/lib/api/with-api";
import { getNotificationPage } from "@/lib/services/notifications";

/**
 * Your notifications, newest first and a batch at a time (#475), and the unread count (#163), the
 * same list as the web's: replies, mentions, invites and events, without
 * anything from or about someone blocked either way. `href` is the web's
 * path; the app maps it to a screen (#425).
 */
export const GET = withApi({ auth: "required", query: NotificationsQuerySchema }, async ({ viewerId, query }) =>
  getNotificationPage(viewerId, query)
);
