import { useInfiniteQuery, useIsMutating, useMutation, useQueryClient, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import type { Page, SavedCommentItem } from "@aresocial/shared/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import { useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { useSignedIn } from "./use-comments";
import { nextCursor, patchCachedPost, postListOptions } from "./use-posts";

/**
 * Your Saved list (#108), like the web's /saved. Saved posts live under the
 * `["posts"]` key like every other post list, so saving or voting anywhere
 * updates them too. Saves change at once and roll back on failure.
 */
export const savedKeys = {
  posts: ["posts", "saved"] as const,
  comments: ["saved", "comments"] as const,
};

export function useSavedPosts(enabled = true) {
  return useInfiniteQuery({
    queryKey: savedKeys.posts,
    ...postListOptions((cursor) => api.me.saved.posts(cursor)),
    enabled,
  });
}

export function useSavedComments() {
  return useInfiniteQuery({
    queryKey: savedKeys.comments,
    queryFn: ({ pageParam }) => api.me.saved.comments(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextCursor<SavedCommentItem>,
  });
}

const setPostSaved = (queryClient: QueryClient, id: string, isSaved: boolean) =>
  patchCachedPost(queryClient, id, (post) => ({ ...post, isSaved }));

/**
 * Saving a post: instant everywhere it's shown, with the web's toasts. Guests
 * get the sign-in modal. The key ties it to its post, like `useVotePost` (#361).
 */
export function useSavePost(post: Pick<FeedPostData, "id" | "isSaved">) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const signedIn = useSignedIn();

  const mutationKey = ["save", post.id];
  const mutation = useMutation({
    mutationKey,
    mutationFn: (saved: boolean) => api.posts.save(post.id, saved),
    onMutate: (saved) => setPostSaved(queryClient, post.id, saved),
    onSuccess: ({ saved }) => {
      setPostSaved(queryClient, post.id, saved);
      toast(saved ? "Post saved" : "Removed from saved", "success");
      // A newly saved post belongs at the top of the Saved list.
      if (saved) void queryClient.invalidateQueries({ queryKey: savedKeys.posts });
    },
    onError: (error, saved) => {
      setPostSaved(queryClient, post.id, !saved);
      toast(errorMessage(error), "danger");
    },
  });

  const isPending = useIsMutating({ mutationKey }) > 0;
  const toggle = signedIn(() => {
    if (!isPending) mutation.mutate(!post.isSaved);
  });
  return { toggle, isPending };
}

/** Unsaving from the Saved list: the comment leaves the list at once, and comes back if the server says no. */
export function useUnsaveComment() {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: (id: string) => api.comments.save(id, false),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: savedKeys.comments });
      const previous = queryClient.getQueryData<InfiniteData<Page<SavedCommentItem>>>(savedKeys.comments);
      queryClient.setQueryData<InfiniteData<Page<SavedCommentItem>>>(savedKeys.comments, (data) =>
        data ? { ...data, pages: data.pages.map((p) => ({ ...p, items: p.items.filter((c) => c.id !== id) })) } : data
      );
      return { previous };
    },
    onSuccess: () => toast("Removed from saved", "success"),
    onError: (error, _id, context) => {
      if (context?.previous) queryClient.setQueryData(savedKeys.comments, context.previous);
      toast(errorMessage(error), "danger");
    },
    // The comment's thread may be cached with its old "saved" state.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["comments"] }),
  });
}
