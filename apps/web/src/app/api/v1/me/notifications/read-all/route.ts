import { apiOk } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { markAllNotificationsRead } from "@/lib/services/notifications";

/** Marks all your notifications read (#163). */
export const POST = withApi({ auth: "required", okStatus: 204 }, async ({ viewerId }) => {
  await markAllNotificationsRead(viewerId);
  return apiOk(null);
});
