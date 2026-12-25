import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ProfileComment } from "@aresocial/shared/api";
import { api } from "@/lib/api";
import { useSession } from "@/providers/session";
import { nextCursor, postListOptions } from "./use-posts";

/**
 * Profiles (#163). A profile's posts live under the `["posts"]` key like
 * every other post list, so votes from the profile update the feed too.
 */
export const profileKeys = {
  detail: (username: string) => ["profile", username] as const,
  posts: (username: string) => ["posts", "user", username] as const,
  comments: (username: string) => ["profile", username, "comments"] as const,
};

export function useProfile(username: string) {
  return useQuery({ queryKey: profileKeys.detail(username), queryFn: () => api.users.get(username) });
}

/** After something you did: your own profile's counts, communities and comments, and with `posts` its posts, load again (#376). */
export function useRefreshOwnProfile() {
  const queryClient = useQueryClient();
  const username = useSession().user?.username;
  return ({ posts = false } = {}) => {
    if (!username) return;
    void queryClient.invalidateQueries({ queryKey: profileKeys.detail(username) });
    if (posts) void queryClient.invalidateQueries({ queryKey: profileKeys.posts(username) });
  };
}

export function useProfilePosts(username: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: profileKeys.posts(username),
    ...postListOptions((cursor) => api.users.posts(username, cursor)),
    enabled,
  });
}

export function useProfileComments(username: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: profileKeys.comments(username),
    queryFn: ({ pageParam }) => api.users.comments(username, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextCursor<ProfileComment>,
    enabled,
  });
}
