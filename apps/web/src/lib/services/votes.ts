export type VoteValue = 1 | -1;

/**
 * What one vote click does to the vote row, the up/down counters and the
 * author's karma. Shared by posts and comments.
 *
 * - no vote yet        → create; counter +1; karma ±1
 * - same vote again    → delete (toggle off); counter −1; karma ∓1
 * - opposite direction → update; both counters move; karma ±2
 *
 * Self-votes never affect karma (AC #58) — callers skip `karma` for them.
 */
export type VoteChange = {
  kind: "create" | "update" | "delete";
  up: number;
  down: number;
  karma: number;
};

export function voteChange(existing: number | null | undefined, value: VoteValue): VoteChange {
  const isUp = value === 1;
  if (existing == null) {
    return { kind: "create", up: isUp ? 1 : 0, down: isUp ? 0 : 1, karma: value };
  }
  if (existing === value) {
    return { kind: "delete", up: isUp ? -1 : 0, down: isUp ? 0 : -1, karma: -value };
  }
  return { kind: "update", up: isUp ? 1 : -1, down: isUp ? -1 : 1, karma: 2 * value };
}

/** Prisma counter update; `undefined` leaves the column untouched. */
export function bump(n: number) {
  return n === 0 ? undefined : { increment: n };
}
