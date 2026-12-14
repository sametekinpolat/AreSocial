import { AccessibilityInfo } from "react-native";
import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import type { FeedPostData } from "@aresocial/shared/posts";
import { useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { nextVote, type VoteCounts, type VoteValue } from "@/lib/votes";
import { useSession } from "@/providers/session";
import { patchCachedPost } from "./use-posts";

/** Writes a post's counts into every cached copy: feed, community lists and its page. */
export function setPostCounts(queryClient: QueryClient, id: string, counts: VoteCounts) {
  patchCachedPost(queryClient, id, (post) => ({ ...post, ...counts }));
}

export const announceScore = (counts: VoteCounts) =>
  AccessibilityInfo.announceForAccessibility(`Score ${counts.upvotes - counts.downvotes}`);

/**
 * Voting on a post (#176). The count changes at once everywhere the post is
 * shown; the server's answer then corrects it, and a failure puts it back
 * with a toast. Guests get the sign-in modal instead.
 */
export function useVotePost(post: Pick<FeedPostData, "id" | "upvotes" | "downvotes" | "myVote">) {
  const queryClient = useQueryClient();
  const { status } = useSession();
  const toast = useToast();

  const mutation = useMutation({
    mutationFn: ({ next }: { next: VoteCounts; previous: VoteCounts }) => api.posts.vote(post.id, next.myVote ?? 0),
    onMutate: ({ next }) => {
      setPostCounts(queryClient, post.id, next);
      announceScore(next);
    },
    onSuccess: (counts) => setPostCounts(queryClient, post.id, counts),
    onError: (error, { previous }) => {
      setPostCounts(queryClient, post.id, previous);
      announceScore(previous);
      toast(errorMessage(error), "danger");
    },
  });

  function vote(pressed: VoteValue) {
    if (status !== "signed-in") {
      router.push("/login");
      return;
    }
    if (mutation.isPending) return;
    const previous: VoteCounts = { upvotes: post.upvotes, downvotes: post.downvotes, myVote: post.myVote };
    mutation.mutate({ next: nextVote(previous, pressed), previous });
  }

  /** Double-tap (#109): only ever adds an upvote, never removes one. */
  const upvote = () => {
    if (post.myVote !== 1) vote(1);
  };

  return { vote, upvote, isPending: mutation.isPending };
}
