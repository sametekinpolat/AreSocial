export type VoteValue = 1 | -1;

/**
 * What changing a vote does to the vote row, the up/down counters and the
 * author's karma. Shared by posts and comments, web and API (#201).
 *
 * Self-votes never affect karma (AC #58) — callers skip `karma` for them.
 */
export type VoteChange = {
  kind: "create" | "update" | "delete";
  up: number;
  down: number;
  karma: number;
};

/**
 * What setting a vote to `target` does (#176, #201): it never toggles, so
 * sending it twice changes nothing the second time.
 * `null` when the vote is already `target`.
 */
export function setVoteChange(existing: number | null | undefined, target: VoteValue | 0): VoteChange | null {
  const from = existing ?? 0;
  if (from === target) return null;
  return {
    kind: from === 0 ? "create" : target === 0 ? "delete" : "update",
    up: (target === 1 ? 1 : 0) - (from === 1 ? 1 : 0),
    down: (target === -1 ? 1 : 0) - (from === -1 ? 1 : 0),
    karma: target - from,
  };
}

/** Prisma counter update; `undefined` leaves the column untouched. */
export function bump(n: number) {
  return n === 0 ? undefined : { increment: n };
}
