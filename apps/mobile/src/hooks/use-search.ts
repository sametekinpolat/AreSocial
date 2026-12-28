import { useEffect, useState } from "react";
import { keepPreviousData, useInfiniteQuery, useQuery, useQueryClient, type InfiniteData, type QueryClient, type QueryKey } from "@tanstack/react-query";
import type { PostSearchHit, SearchResponse } from "@aresocial/shared/api";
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

/** Every search's results; suggestions and recent searches have other keys. */
const resultsKey = ["search", "results"] as const;

export type SearchInput = { q: string; type: SearchType; sort: SearchSort; community?: string };

/**
 * Results a page at a time: the web numbers its pages, the app loads the
 * next one at the end of the list, up to the web's 10 pages.
 */
export function useSearchResults(input: SearchInput) {
  return useInfiniteQuery({
    queryKey: [...resultsKey, input.q, input.type, input.sort, input.community ?? ""],
    queryFn: ({ pageParam }) => api.search.run({ ...input, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last: SearchResponse) => (last.page < last.pageCount ? last.page + 1 : undefined),
    enabled: canSearch(input.q),
    placeholderData: keepPreviousData,
  });
}

type CachedResults = InfiniteData<SearchResponse>;
type HitOf<T extends SearchType> = Extract<SearchResponse, { type: T }>["items"][number];

/**
 * Changes the posts or communities in every cached search (#427), so an action
 * shows there too. `update` returns the same object for the ones it leaves
 * alone: their pages then stay the same, and their cards aren't drawn again.
 */
export function updateSearchResults<T extends "posts" | "communities">(queryClient: QueryClient, type: T, update: (hit: HitOf<T>) => HitOf<T>) {
  const updatePage = (page: SearchResponse): SearchResponse => {
    if (page.type !== type) return page;
    const before = page.items as HitOf<T>[];
    const items = before.map(update);
    return items.some((hit, i) => hit !== before[i]) ? ({ ...page, items } as SearchResponse) : page;
  };
  queryClient.setQueriesData<CachedResults>({ queryKey: resultsKey }, (data) => data && { ...data, pages: data.pages.map(updatePage) });
}

const findPost = (data: CachedResults | undefined, id: string) =>
  data?.pages.flatMap((page): PostSearchHit[] => (page.type === "posts" ? page.items : [])).find((hit) => hit.id === id);

/** A post in any cached search. */
export function findSearchedPost(queryClient: QueryClient, id: string) {
  for (const [, data] of queryClient.getQueriesData<CachedResults>({ queryKey: resultsKey })) {
    const post = findPost(data, id);
    if (post) return post;
  }
  return undefined;
}

/**
 * Takes a deleted post out of every cached search (#427). The searches that
 * found it count one post less, on each of their tabs and sorts, unless the
 * server stopped counting ("200+").
 */
export function removeSearchedPost(queryClient: QueryClient, id: string) {
  const cached = queryClient.getQueriesData<CachedResults>({ queryKey: resultsKey });
  const searchOf = ([, , q, , , community]: QueryKey) => JSON.stringify([q, community]);
  const found = new Set(cached.filter(([, data]) => findPost(data, id)).map(([key]) => searchOf(key)));
  const removeFrom = (page: SearchResponse): SearchResponse => {
    const less = (n: number) => (page.more?.posts ? n : Math.max(0, n - 1));
    const counts = { ...page.counts, posts: less(page.counts.posts) };
    return page.type === "posts"
      ? { ...page, counts, total: less(page.total), items: page.items.filter((hit) => hit.id !== id) }
      : { ...page, counts };
  };
  for (const [key, data] of cached) {
    if (data && found.has(searchOf(key))) queryClient.setQueryData<CachedResults>(key, { ...data, pages: data.pages.map(removeFrom) });
  }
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
