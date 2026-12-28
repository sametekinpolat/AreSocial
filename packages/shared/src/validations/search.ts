import { z } from "zod";
import { COMMUNITY_LIMITS } from "./community";

/** Shared by the search page, the quick search and the service (#54). */
export const SEARCH_LIMITS = {
  /** Shorter queries return nothing instead of matching almost everything. */
  queryMin: 2,
  /** Longer queries are cut to this length. */
  queryMax: 100,
  /** At most this many words are matched; the rest are ignored. */
  termsMax: 8,
  pageSize: 20,
  /** Deeper pages aren't served; refine the search instead. */
  maxPages: 10,
  /** Relevance ranks at most this many posts or comments, the newest that match (#389). */
  rankMax: 1000,
  /** Quick search in the header (#125). */
  suggest: { communities: 3, users: 3, posts: 5 },
} as const;

export const SEARCH_TYPES = ["posts", "comments", "communities", "users"] as const;
export type SearchType = (typeof SEARCH_TYPES)[number];

/** Relevance needs a query; Top means score, members or karma depending on the type. */
export const SEARCH_SORTS = ["relevance", "new", "top"] as const;
export type SearchSort = (typeof SEARCH_SORTS)[number];

/** URL values can repeat (`?q=a&q=b`); the first one counts. */
const first = (value: unknown) => (Array.isArray(value) ? value[0] : value);

/** Typed text as the server searches it: spaces collapsed, trimmed, cut to the maximum. */
export const normalizeSearchText = (text: string) => text.replace(/\s+/g, " ").trim().slice(0, SEARCH_LIMITS.queryMax).trim();

const queryField = z.preprocess(
  first,
  z
    .string()
    .transform(normalizeSearchText)
    .catch("")
);

/**
 * Search parameters from a URL. People edit URLs by hand, so a bad value
 * falls back to its default instead of failing the whole search.
 */
export const SearchParamsSchema = z.object({
  q: queryField,
  type: z.preprocess(first, z.enum(SEARCH_TYPES).catch("posts")),
  sort: z.preprocess(first, z.enum(SEARCH_SORTS).catch("relevance")),
  page: z.preprocess(first, z.coerce.number().int().min(1).max(SEARCH_LIMITS.maxPages).catch(1)),
  /** Scope to one community, by name. */
  community: z.preprocess(
    first,
    z.string().trim().max(COMMUNITY_LIMITS.nameMax).regex(COMMUNITY_LIMITS.namePattern).optional().catch(undefined)
  ),
  /** Include NSFW results. Supported here, not shown on the page yet. */
  nsfw: z.preprocess(first, z.enum(["1", "true"]).optional().catch(undefined)).transform((v) => v !== undefined),
});

export type SearchParams = z.output<typeof SearchParamsSchema>;

/** Parses search parameters; never fails. */
export function parseSearchParams(raw: Record<string, unknown>): SearchParams {
  return SearchParamsSchema.parse(raw);
}

/** Parameters for the quick search (#125): only the query and an optional scope. */
export const SuggestParamsSchema = SearchParamsSchema.pick({ q: true, community: true, nsfw: true });
export type SuggestParams = z.output<typeof SuggestParamsSchema>;
