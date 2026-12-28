import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData, type QueryClient, type QueryKey } from "@tanstack/react-query";
import type { Page } from "@aresocial/shared/api";
import type { CommunityPostSort, HomeFeedSort } from "@aresocial/shared/validations/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import { api } from "@/lib/api";
import { findSearchedPost, updateSearchResults } from "./use-search";

/**
 * Reading posts and communities (#173), with TanStack Query: infinite lists
 * follow the API's cursors (#161). Sign-in refetches everything and sign-out
 * clears it (SessionProvider), so guest and account data never mix.
 */

export const postKeys = {
  /** Every home feed: Latest, Top and Events (#420). */
  feed: ["posts", "feed"] as const,
  homeFeed: (sort: HomeFeedSort) => ["posts", "feed", sort] as const,
  /** `flair` (#320): only that flair's posts; every list of the community starts with `["posts", "community", name]`. */
  community: (name: string, sort: CommunityPostSort, flair: string | null = null) => ["posts", "community", name, sort, flair ?? "all"] as const,
  post: (id: string) => ["post", id] as const,
};

/**
 * Changes a post in every cached copy: feed, community lists, its page and
 * search results (#427). A new place that keeps posts belongs here too.
 */
export function patchCachedPost(queryClient: QueryClient, id: string, patch: (post: FeedPostData) => FeedPostData) {
  const apply = (post: FeedPostData) => (post.id === id ? patch(post) : post);
  queryClient.setQueriesData<InfiniteData<Page<FeedPostData>>>({ queryKey: ["posts"] }, (data) =>
    data ? { ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.map(apply) })) } : data
  );
  queryClient.setQueryData<FeedPostData>(postKeys.post(id), (post) => (post ? apply(post) : post));
  updateSearchResults(queryClient, "posts", (hit) => (hit.id === id ? { ...patch(hit), highlight: hit.highlight } : hit));
}

export const communityKeys = {
  detail: (name: string) => ["community", name] as const,
};

/**
 * The next page's cursor. Stops at a cursor this list already loaded: a
 * misbehaving response would otherwise make the list ask again at once,
 * over and over, until the API's rate limit stopped it.
 */
export const nextCursor = <T = FeedPostData>(
  last: Page<T>,
  _pages: Page<T>[],
  _lastParam: string | undefined,
  params: (string | undefined)[]
) => (last.nextCursor && !params.includes(last.nextCursor) ? last.nextCursor : undefined);

/**
 * The most pages a post list keeps (#209). Past this, the page furthest from
 * the one being loaded is dropped, and loads again if you scroll back to it.
 * It bounds both memory and how many requests a background refetch makes.
 */
export const MAX_LIST_PAGES = 8;

/**
 * A post list's page param: the cursors from the top of the list down to
 * this page (`[]` is the first page). The API only hands out next cursors,
 * so keeping the path is how a dropped page above can be loaded again.
 */
export type CursorPath = string[];

/**
 * Options for a post list as an infinite query: cursor paging both ways and
 * at most `MAX_LIST_PAGES` pages in memory. Spread into `useInfiniteQuery`.
 */
export function postListOptions(fetchPage: (cursor?: string) => Promise<Page<FeedPostData>>) {
  return {
    queryFn: ({ pageParam }: { pageParam: CursorPath }) => fetchPage(pageParam.at(-1)),
    initialPageParam: [] as CursorPath,
    getNextPageParam: (last: Page<FeedPostData>, _pages: Page<FeedPostData>[], lastParam: CursorPath) =>
      // A cursor already on the path would loop; see `nextCursor`.
      last.nextCursor && !lastParam.includes(last.nextCursor) ? [...lastParam, last.nextCursor] : undefined,
    getPreviousPageParam: (_first: Page<FeedPostData>, _pages: Page<FeedPostData>[], firstParam: CursorPath) =>
      firstParam.length ? firstParam.slice(0, -1) : undefined,
    maxPages: MAX_LIST_PAGES,
  };
}

/**
 * Pull to refresh (#209): keeps only the first loaded page, relabelled as
 * the top of the list, so the refetch that follows is one request instead
 * of one per loaded page, one after another. The page stays on screen
 * until the fresh top page replaces it. Also for lists that never drop a
 * page, such as comments: their first page is the top already.
 */
export async function refreshFromTop(queryClient: QueryClient, queryKey: QueryKey) {
  queryClient.setQueryData<InfiniteData<unknown>>(queryKey, (data) =>
    data && data.pages.length
      ? { pages: data.pages.slice(0, 1), pageParams: [Array.isArray(data.pageParams[0]) ? ([] satisfies CursorPath) : data.pageParams[0]] }
      : data
  );
  await queryClient.refetchQueries({ queryKey, exact: true });
}

export function useFeed(sort: HomeFeedSort) {
  return useInfiniteQuery({ queryKey: postKeys.homeFeed(sort), ...postListOptions((cursor) => api.feed(sort, cursor)) });
}

export function useCommunityPosts(name: string, sort: CommunityPostSort, flair: string | null = null) {
  return useInfiniteQuery({
    queryKey: postKeys.community(name, sort, flair),
    ...postListOptions((cursor) => api.communities.posts(name, sort, cursor, flair ?? undefined)),
  });
}

export function useCommunity(name: string) {
  return useQuery({ queryKey: communityKeys.detail(name), queryFn: () => api.communities.get(name) });
}

/** A post seen in any loaded list or search, so its page opens instantly while it refreshes. */
export function findLoadedPost(queryClient: QueryClient, id: string): FeedPostData | undefined {
  for (const [, data] of queryClient.getQueriesData<InfiniteData<Page<FeedPostData>>>({ queryKey: ["posts"] })) {
    for (const page of data?.pages ?? []) {
      const post = page.items.find((p) => p.id === id);
      if (post) return post;
    }
  }
  return findSearchedPost(queryClient, id);
}

export function usePost(id: string) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: postKeys.post(id),
    queryFn: () => api.posts.get(id),
    placeholderData: () => findLoadedPost(queryClient, id),
  });
}

/** Every item of an infinite list, without repeats when pages shift between loads. */
export function flattenPages<T extends { id: string }>(data: InfiniteData<Page<T>> | undefined): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const page of data?.pages ?? []) {
    for (const item of page.items) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
}
