import { PageQuerySchema } from "@aresocial/shared/validations/api";
import { withApi } from "@/lib/api/with-api";
import { getSavedPostsPage } from "@/lib/services/saved";

/** Your saved posts, newest saved first, one batch at a time (#108). */
export const GET = withApi({ auth: "required", query: PageQuerySchema }, ({ viewerId, query }) =>
  getSavedPostsPage(viewerId, query.cursor)
);
