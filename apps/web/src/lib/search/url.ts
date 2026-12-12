import type { SearchParams } from "@aresocial/shared/validations/search";

/**
 * Link to the search page (#124). Defaults are left out, so URLs stay short:
 * `/search?q=chess`, `/search?q=chess&type=users&sort=top`.
 */
export function searchHref(params: Partial<SearchParams>): string {
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.type && params.type !== "posts") query.set("type", params.type);
  if (params.sort && params.sort !== "relevance") query.set("sort", params.sort);
  if (params.community) query.set("community", params.community);
  if (params.nsfw) query.set("nsfw", "1");
  if (params.page && params.page > 1) query.set("page", String(params.page));
  const qs = query.toString();
  return qs ? `/search?${qs}` : "/search";
}
