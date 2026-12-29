import { useEffect, useRef } from "react";
import { useIsMutating, useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import type { FeedPostData } from "@aresocial/shared/posts";
import { useToast } from "@/components/ui";
import { announceOnIOS } from "@/lib/announce";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { nextVote, type VoteCounts, type VoteValue } from "@/lib/votes";
import { useSession } from "@/providers/session";
import { patchCachedPost } from "./use-posts";

/** Writes a post's counts into every cached copy, search results included. */
export function setPostCounts(queryClient: QueryClient, id: string, counts: VoteCounts) {
  patchCachedPost(queryClient, id, (post) => ({ ...post, ...counts }));
}

/** On Android the score itself is a live region (`VoteControl`). */
export const announceScore = (counts: VoteCounts) => announceOnIOS(`Score ${counts.upvotes - counts.downvotes}`);

/**
 * Voting on a post (#176). The count changes at once everywhere the post is
 * shown; the server's answer then corrects it, and a failure puts it back
 * with a toast. Guests get the sign-in modal instead.
 *
 * The key ties a vote to its post (#361). Lists reuse a card for another
 * post, and a pending mutation without a key would take over the new post's
 * callbacks and write its answer there. A changed key lets it finish alone.
 *
 * A tap can come before the last vote is drawn. It goes by `latest`, not by
 * the drawn post: that sent the same vote twice, and a failure then put back
 * the count from before the first one.
 */
export function useVotePost(post: Pick<FeedPostData, "id" | "upvotes" | "downvotes" | "myVote">) {
  const queryClient = useQueryClient();
  const { status } = useSession();
  const toast = useToast();

  const { id, upvotes, downvotes, myVote } = post;
  const latest = useRef({ id, upvotes, downvotes, myVote });
  useEffect(() => {
    latest.current = { id, upvotes, downvotes, myVote };
  }, [id, upvotes, downvotes, myVote]);
  const setCounts = (counts: VoteCounts) => {
    setPostCounts(queryClient, id, counts);
    // The card may show another post by now.
    if (latest.current.id === id) latest.current = { id, upvotes: counts.upvotes, downvotes: counts.downvotes, myVote: counts.myVote };
  };

  const mutationKey = ["vote", id];
  const mutation = useMutation({
    mutationKey,
    mutationFn: ({ next }: { next: VoteCounts; previous: VoteCounts }) => api.posts.vote(id, next.myVote ?? 0),
    onMutate: ({ next }) => {
      setCounts(next);
      announceScore(next);
    },
    onSuccess: setCounts,
    onError: (error, { previous }) => {
      setCounts(previous);
      announceScore(previous);
      toast(errorMessage(error), "danger");
    },
  });

  // Counted by key, so a card that shows the post again still knows its vote is being sent.
  const isPending = useIsMutating({ mutationKey }) > 0;

  function vote(pressed: VoteValue) {
    if (status !== "signed-in") {
      router.push("/login");
      return;
    }
    if (queryClient.isMutating({ mutationKey }) > 0) return;
    const { upvotes, downvotes, myVote } = latest.current;
    const previous: VoteCounts = { upvotes, downvotes, myVote };
    mutation.mutate({ next: nextVote(previous, pressed), previous });
  }

  /** Double-tap (#109): only ever adds an upvote, never removes one. */
  const upvote = () => {
    if (latest.current.myVote !== 1) vote(1);
  };

  return { vote, upvote, isPending };
}
