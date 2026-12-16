import type { SearchResponse } from "@aresocial/shared/api";
import { SearchParamsSchema } from "@aresocial/shared/validations/search";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { search } from "@/lib/services/search";

/**
 * The web's search page for the app (#268): one page of posts, comments,
 * communities or people for `?q=`, with `type`, `sort`, `page` and an
 * optional `community` scope. Same matching, ordering, block and visibility
 * rules and rate limit as the web, because it is the same service. Bad
 * values fall back to their defaults, as on the web.
 */
export const GET = withApi(
  { auth: "optional", query: SearchParamsSchema },
  async ({ viewerId, query, ip }): Promise<ApiResult<SearchResponse>> => {
    const result = await search(query, { viewerId, ip });
    return result.ok ? apiOk(result.data) : result;
  }
);
