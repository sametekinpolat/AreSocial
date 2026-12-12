import type { FeedPostData } from "@aresocial/shared/posts";

export type VoteValue = 1 | -1;
export type VoteCounts = Pick<FeedPostData, "upvotes" | "downvotes" | "myVote">;

/**
 * What tapping an arrow does, like the web's vote buttons (#176): the same
 * arrow again removes the vote, the other one switches it. The app sends the
 * resulting vote (`myVote ?? 0`) to the API, which sets rather than toggles.
 */
export function nextVote(current: VoteCounts, pressed: VoteValue): VoteCounts {
  let { upvotes, downvotes } = current;
  if (current.myVote === 1) upvotes -= 1;
  if (current.myVote === -1) downvotes -= 1;
  const myVote = current.myVote === pressed ? null : pressed;
  if (myVote === 1) upvotes += 1;
  if (myVote === -1) downvotes += 1;
  return { upvotes, downvotes, myVote };
}
