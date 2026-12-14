import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ProfileComment } from "@aresocial/shared/api";
import { api } from "@/lib/api";
import { useSession } from "@/providers/session";
import { nextCursor } from "./use-posts";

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

export function useProfilePosts(username: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: profileKeys.posts(username),
    queryFn: ({ pageParam }) => api.users.posts(username, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextCursor,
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

/** Saves your display name, then refreshes your session and profile. */
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const { reload, user } = useSession();
  return useMutation({
    mutationFn: (name: string) => api.me.updateProfile({ name }),
    onSuccess: async () => {
      await reload();
      if (user?.username) await queryClient.invalidateQueries({ queryKey: profileKeys.detail(user.username) });
      // Post cards carry the author's display name.
      await queryClient.invalidateQueries({ queryKey: ["posts"] });
    },
  });
}
