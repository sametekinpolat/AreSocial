import { ReadAllQuerySchema } from "@aresocial/shared/validations/api";
import { apiOk } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { markAllNotificationsRead } from "@/lib/services/notifications";

/** Marks all your notifications read (#163), or with `?upTo=` only those up to that time (#380). */
export const POST = withApi({ auth: "required", query: ReadAllQuerySchema, okStatus: 204 }, async ({ viewerId, query }) => {
  await markAllNotificationsRead(viewerId, query.upTo);
  return apiOk(null);
});
