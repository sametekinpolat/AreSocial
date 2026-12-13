import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import type { Page } from "@aresocial/shared/api";
import type { CommunityPostSort } from "@aresocial/shared/validations/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import { api } from "@/lib/api";

/**
 * Reading posts and communities (#173), with TanStack Query: infinite lists
 * follow the API's cursors (#161). Sign-in refetches everything and sign-out
 * clears it (SessionProvider), so guest and account data never mix.
 */

export const postKeys = {
  feed: ["posts", "feed"] as const,
  community: (name: string, sort: CommunityPostSort) => ["posts", "community", name, sort] as const,
  post: (id: string) => ["post", id] as const,
};

/** Changes a post in every cached copy: feed, community lists and its page. */
export function patchCachedPost(queryClient: QueryClient, id: string, patch: (post: FeedPostData) => FeedPostData) {
  const apply = (post: FeedPostData) => (post.id === id ? patch(post) : post);
  queryClient.setQueriesData<InfiniteData<Page<FeedPostData>>>({ queryKey: ["posts"] }, (data) =>
    data ? { ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.map(apply) })) } : data
  );
  queryClient.setQueryData<FeedPostData>(postKeys.post(id), (post) => (post ? apply(post) : post));
}

export const communityKeys = {
  detail: (name: string) => ["community", name] as const,
};

/**
 * The next page's cursor. Stops at a cursor this list already loaded: a
 * misbehaving response would otherwise make the list ask again at once,
 * over and over, until the API's rate limit stopped it.
 */
export const nextCursor = (
  last: Page<FeedPostData>,
  _pages: Page<FeedPostData>[],
  _lastParam: string | undefined,
  params: (string | undefined)[]
) => (last.nextCursor && !params.includes(last.nextCursor) ? last.nextCursor : undefined);

export function useFeed() {
  return useInfiniteQuery({
    queryKey: postKeys.feed,
    queryFn: ({ pageParam }) => api.feed(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextCursor,
  });
}

export function useCommunityPosts(name: string, sort: CommunityPostSort) {
  return useInfiniteQuery({
    queryKey: postKeys.community(name, sort),
    queryFn: ({ pageParam }) => api.communities.posts(name, sort, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextCursor,
  });
}

export function useCommunity(name: string) {
  return useQuery({ queryKey: communityKeys.detail(name), queryFn: () => api.communities.get(name) });
}

/** A post seen in any loaded list, so its page opens instantly while it refreshes. */
export function findLoadedPost(queryClient: QueryClient, id: string): FeedPostData | undefined {
  for (const [, data] of queryClient.getQueriesData<InfiniteData<Page<FeedPostData>>>({ queryKey: ["posts"] })) {
    for (const page of data?.pages ?? []) {
      const post = page.items.find((p) => p.id === id);
      if (post) return post;
    }
  }
  return undefined;
}

export function usePost(id: string) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: postKeys.post(id),
    queryFn: () => api.posts.get(id),
    placeholderData: () => findLoadedPost(queryClient, id),
  });
}

/** Every post of an infinite list, without repeats when pages shift between loads. */
export function flattenPages(data: InfiniteData<Page<FeedPostData>> | undefined): FeedPostData[] {
  const seen = new Set<string>();
  const out: FeedPostData[] = [];
  for (const page of data?.pages ?? []) {
    for (const post of page.items) {
      if (seen.has(post.id)) continue;
      seen.add(post.id);
      out.push(post);
    }
  }
  return out;
}
