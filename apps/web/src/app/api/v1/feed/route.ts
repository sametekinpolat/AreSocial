import { HomeFeedQuerySchema } from "@aresocial/shared/validations/api";
import { withApi } from "@/lib/api/with-api";
import { getHomeFeedPage } from "@/lib/services/posts";

/** The home feed in `?sort=` order (#420), one batch at a time: `?cursor=` from the previous batch's `nextCursor` (#161). */
export const GET = withApi({ auth: "optional", query: HomeFeedQuerySchema }, async ({ viewerId, query }) =>
  getHomeFeedPage(viewerId, query.cursor, query.sort)
);
