import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import type { CommentData } from "@aresocial/shared/comments";
import { useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { nextVote, type VoteCounts, type VoteValue } from "@/lib/votes";
import { useSession } from "@/providers/session";
import { patchCachedPost } from "./use-posts";
import { announceScore } from "./use-vote";

/**
 * A post's comments (#178): one flat list per post, like the web, turned
 * into a tree on screen. Writes go to the server first; votes and saves
 * change at once and roll back on failure.
 */
export const commentKeys = { list: (postId: string) => ["comments", postId] as const };

export function useComments(postId: string) {
  return useQuery({ queryKey: commentKeys.list(postId), queryFn: () => api.posts.comments(postId) });
}

function patchComment(queryClient: QueryClient, postId: string, id: string, patch: (c: CommentData) => CommentData) {
  queryClient.setQueryData<CommentData[]>(commentKeys.list(postId), (list) => list?.map((c) => (c.id === id ? patch(c) : c)));
}

const bumpCommentCount = (queryClient: QueryClient, postId: string, by: number) =>
  patchCachedPost(queryClient, postId, (post) => ({ ...post, commentCount: Math.max(0, post.commentCount + by) }));

/** Runs `action` for signed-in users; guests get the sign-in modal. */
export function useSignedIn() {
  const { status } = useSession();
  return (action: () => void) => () => {
    if (status === "signed-in") action();
    else router.push("/login");
  };
}

/** Adding a comment or reply. The new comment joins the cached list, so it appears in place. */
export function useAddComment(postId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { body: string; parentCommentId?: string }) => api.posts.comment(postId, input),
    onSuccess: (comment) => {
      queryClient.setQueryData<CommentData[]>(commentKeys.list(postId), (list) => [...(list ?? []), comment]);
      bumpCommentCount(queryClient, postId, 1);
    },
  });
}

export function useEditComment(postId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) => api.comments.edit(id, body),
    onSuccess: (comment) => patchComment(queryClient, postId, comment.id, () => comment),
  });
}

/** What a deleted comment looks like to everyone, as the API sends it. */
export const asDeleted = (c: CommentData): CommentData => ({
  ...c,
  body: null,
  isDeleted: true,
  upvotes: 0,
  downvotes: 0,
  authorId: "",
  authorHandle: "deleted",
  authorUsername: null,
  authorKarma: 0,
  myVote: null,
  isSaved: false,
  isHidden: false,
});

export function useDeleteComment(postId: string) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (id: string) => api.comments.delete(id),
    onSuccess: (_, id) => {
      patchComment(queryClient, postId, id, asDeleted);
      bumpCommentCount(queryClient, postId, -1);
      toast("Comment deleted.", "success");
    },
    onError: (error) => toast(errorMessage(error), "danger"),
  });
}

/** Voting on a comment, like `useVotePost`: instant, corrected by the server, rolled back on failure. */
export function useVoteComment(postId: string, comment: CommentData) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const signedIn = useSignedIn();
  const set = (counts: VoteCounts) => patchComment(queryClient, postId, comment.id, (c) => ({ ...c, ...counts }));

  const mutation = useMutation({
    mutationFn: ({ next }: { next: VoteCounts; previous: VoteCounts }) => api.comments.vote(comment.id, next.myVote ?? 0),
    onMutate: ({ next }) => {
      set(next);
      announceScore(next);
    },
    onSuccess: set,
    onError: (error, { previous }) => {
      set(previous);
      announceScore(previous);
      toast(errorMessage(error), "danger");
    },
  });

  const vote = (pressed: VoteValue) =>
    signedIn(() => {
      if (mutation.isPending) return;
      const previous: VoteCounts = { upvotes: comment.upvotes, downvotes: comment.downvotes, myVote: comment.myVote };
      mutation.mutate({ next: nextVote(previous, pressed), previous });
    })();

  /** Double-tap (#109): only ever adds an upvote, never removes one. */
  const upvote = () => {
    if (comment.myVote !== 1) vote(1);
  };

  return { vote, upvote, isPending: mutation.isPending };
}

/** Saving a comment: instant, with the web's toasts; rolled back on failure. */
export function useSaveComment(postId: string, comment: CommentData) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const signedIn = useSignedIn();
  const set = (isSaved: boolean) => patchComment(queryClient, postId, comment.id, (c) => ({ ...c, isSaved }));

  const mutation = useMutation({
    mutationFn: (saved: boolean) => api.comments.save(comment.id, saved),
    onMutate: set,
    onSuccess: ({ saved }) => {
      set(saved);
      toast(saved ? "Comment saved" : "Removed from saved", "success");
    },
    onError: (error, saved) => {
      set(!saved);
      toast(errorMessage(error), "danger");
    },
  });

  const toggle = signedIn(() => {
    if (!mutation.isPending) mutation.mutate(!comment.isSaved);
  });
  return { toggle, isPending: mutation.isPending };
}
