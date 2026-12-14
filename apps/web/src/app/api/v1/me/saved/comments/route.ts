import { PageQuerySchema } from "@aresocial/shared/validations/api";
import { withApi } from "@/lib/api/with-api";
import { getSavedCommentsPage } from "@/lib/services/saved";

/** Your saved comments, newest saved first, one batch at a time (#108). */
export const GET = withApi({ auth: "required", query: PageQuerySchema }, ({ viewerId, query }) =>
  getSavedCommentsPage(viewerId, query.cursor)
);
