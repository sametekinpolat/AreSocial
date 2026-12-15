import type { UnreadCountResponse } from "@aresocial/shared/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { countUnreadNotifications } from "@/lib/services/notifications";

/** How many notifications are unread (#163), for the app's Alerts badge. */
export const GET = withApi({ auth: "required" }, async ({ viewerId }): Promise<ApiResult<UnreadCountResponse>> =>
  apiOk({ unread: await countUnreadNotifications(viewerId) })
);
