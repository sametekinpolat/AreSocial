import { PageQuerySchema, UserParamsSchema } from "@aresocial/shared/validations/api";
import { withApi } from "@/lib/api/with-api";
import { getProfilePostsPage } from "@/lib/services/users";

/** Someone's posts, newest first, one batch at a time (#163). */
export const GET = withApi(
  { auth: "optional", params: UserParamsSchema, query: PageQuerySchema },
  ({ viewerId, params, query }) => getProfilePostsPage(params.username, viewerId, query.cursor)
);
