import { PageQuerySchema, UserParamsSchema } from "@aresocial/shared/validations/api";
import { withApi } from "@/lib/api/with-api";
import { getProfileCommentsPage } from "@/lib/services/users";

/** Someone's comments, newest first, one batch at a time (#163). */
export const GET = withApi(
  { auth: "optional", params: UserParamsSchema, query: PageQuerySchema },
  ({ viewerId, params, query }) => getProfileCommentsPage(params.username, viewerId, query.cursor)
);
