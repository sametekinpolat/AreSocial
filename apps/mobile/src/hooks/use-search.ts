import { useEffect, useState } from "react";
import { keepPreviousData, useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SearchResponse } from "@aresocial/shared/api";
import { SEARCH_LIMITS, SuggestParamsSchema, type SearchSort, type SearchType } from "@aresocial/shared/validations/search";
import { api } from "@/lib/api";
import { readRecentSearches, recentSearchesKey, withRecent, writeRecentSearches } from "@/lib/recent-searches";

/** Search (#268): the web's search page and quick search, through `/api/v1/search`. */

/** The query as the server will see it: spaces collapsed, trimmed, cut to the maximum. */
export const normalizeQuery = (raw: string) => SuggestParamsSchema.parse({ q: raw }).q;

/** Long enough to search; shorter queries would match almost everything. */
export const canSearch = (q: string) => q.length >= SEARCH_LIMITS.queryMin;

/** Wait this long after the last keystroke before asking, like the web. */
export const SUGGEST_DELAY_MS = 250;

export function useDebounced<T>(value: T, ms: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

/** Suggestions for what's typed, after a pause; the last results stay up while the next load. */
export function useSuggestions(raw: string, community: string | null) {
  const q = useDebounced(normalizeQuery(raw), SUGGEST_DELAY_MS);
  return useQuery({
    queryKey: ["search", "suggestions", q, community ?? ""],
    queryFn: () => api.search.suggestions(q, community ?? undefined),
    enabled: canSearch(q),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

export type SearchInput = { q: string; type: SearchType; sort: SearchSort; community?: string };

/**
 * Results a page at a time: the web numbers its pages, the app loads the
 * next one at the end of the list, up to the web's 10 pages.
 */
export function useSearchResults(input: SearchInput) {
  return useInfiniteQuery({
    queryKey: ["search", "results", input.q, input.type, input.sort, input.community ?? ""],
    queryFn: ({ pageParam }) => api.search.run({ ...input, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last: SearchResponse) => (last.page < last.pageCount ? last.page + 1 : undefined),
    enabled: canSearch(input.q),
    placeholderData: keepPreviousData,
  });
}

/** Recent searches on this device, and ways to add to and clear them. The session provider deletes them when a session ends (#430). */
export function useRecentSearches() {
  const queryClient = useQueryClient();
  const recent = useQuery({ queryKey: recentSearchesKey, queryFn: readRecentSearches, staleTime: Infinity });
  const save = (list: string[]) => {
    queryClient.setQueryData(recentSearchesKey, list);
    void writeRecentSearches(list);
  };
  return {
    list: recent.data ?? [],
    add: (q: string) => save(withRecent(queryClient.getQueryData<string[]>(recentSearchesKey) ?? recent.data ?? [], q)),
    remove: (q: string) => save((recent.data ?? []).filter((s) => s !== q)),
    clear: () => save([]),
  };
}
