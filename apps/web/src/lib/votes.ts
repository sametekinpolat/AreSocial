/** Client-side vote arithmetic for the optimistic vote controls (#201). */

export type VoteValue = 1 | -1;

/** What the server answers after a vote: the counts and the viewer's vote as stored. */
export type VoteResult = { upvotes: number; downvotes: number; myVote: VoteValue | null };

/** The vote a click asks for: the same arrow again clears it (0). */
export function targetVote(current: VoteValue | null, pressed: VoteValue): VoteValue | 0 {
  return current === pressed ? 0 : pressed;
}

/** Counts after moving the viewer's vote from `from` to `to`, before the server answers. */
export function applyVote(
  state: { up: number; down: number; mine: VoteValue | null },
  to: VoteValue | 0
): { up: number; down: number; mine: VoteValue | null } {
  const from = state.mine ?? 0;
  return {
    up: state.up - (from === 1 ? 1 : 0) + (to === 1 ? 1 : 0),
    down: state.down - (from === -1 ? 1 : 0) + (to === -1 ? 1 : 0),
    mine: to === 0 ? null : to,
  };
}
