import { NotificationParamsSchema } from "@aresocial/shared/validations/api";
import { apiOk } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { markNotificationRead } from "@/lib/services/notifications";

/** Marks one of your notifications read (#163). Safe to repeat; other people's ids change nothing. */
export const POST = withApi({ auth: "required", params: NotificationParamsSchema, okStatus: 204 }, async ({ viewerId, params }) => {
  await markNotificationRead(viewerId, params.id);
  return apiOk(null);
});
