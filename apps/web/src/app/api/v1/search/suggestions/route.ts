import type { SearchSuggestionsResponse } from "@aresocial/shared/api";
import { SuggestParamsSchema } from "@aresocial/shared/validations/search";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { searchSuggestions } from "@/lib/services/search";

/**
 * Suggestions while typing (#268), the web's quick search: the best few
 * communities, people and posts for `?q=`, posts scoped by `?community=`.
 * Shares the web's suggestion rate limit.
 */
export const GET = withApi(
  { auth: "optional", query: SuggestParamsSchema },
  async ({ viewerId, query, ip }): Promise<ApiResult<SearchSuggestionsResponse>> => {
    const result = await searchSuggestions(query, { viewerId, ip });
    return result.ok ? apiOk(result.data) : result;
  }
);
