import { useSyncExternalStore } from "react";
import type { RsvpResponse } from "@aresocial/shared/api";
import type { VoteState } from "@/lib/votes";

/**
 * Your votes, saves and RSVPs in this tab (#379, #482). Next shows a visited page from the
 * data it fetched before when you go Back, and feeds keep the posts loaded
 * further down (#167), so what you did since then has to come from here.
 *
 * Both sides carry the server's time: data when it was read (`asOf`, see
 * `lib/dated.ts`), a change when it was stored (`at`). The newest wins, so a
 * page loaded after you voted on your phone is never overruled. The map holds
 * one small entry per item and ends with the tab.
 */

export type Changes = { vote: VoteState; saved: boolean; rsvp: RsvpResponse };
type Change<T> = { value: T; at: number };

const changes = new Map<string, Change<unknown>>();
const listeners = new Set<() => void>();

/** Per viewer, so nothing carries over to another account in the same tab. */
const keyOf = (viewerId: string, kind: keyof Changes, id: string) => `${viewerId}:${kind}:${id}`;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function changeOf<K extends keyof Changes>(viewerId: string | null, kind: K, id: string) {
  return viewerId ? (changes.get(keyOf(viewerId, kind, id)) as Change<Changes[K]> | undefined) : undefined;
}

/** Keeps what the server stored. An older answer that arrives late changes nothing. */
export function recordChange<K extends keyof Changes>(viewerId: string | null, kind: K, id: string, value: Changes[K], at: number) {
  if (!viewerId || (changeOf(viewerId, kind, id)?.at ?? 0) > at) return;
  changes.set(keyOf(viewerId, kind, id), { value, at });
  listeners.forEach((listener) => listener());
}

/** Newer data than a recorded change replaces it, so older copies of the item elsewhere follow. */
export function takeNewer<K extends keyof Changes>(viewerId: string | null, kind: K, id: string, value: Changes[K], asOf: number) {
  const change = changeOf(viewerId, kind, id);
  if (change && asOf > change.at) recordChange(viewerId, kind, id, value, asOf);
}

/** The rule: a change counts unless the data was read after it. */
export const newest = <T>(value: T, asOf: number, change: Change<T> | undefined): T =>
  change && change.at >= asOf ? change.value : value;

/** Your change to an item, kept up to date; compare it with the data shown through `newest`. */
export function useChange<K extends keyof Changes>(viewerId: string | null, kind: K, id: string) {
  return useSyncExternalStore(
    subscribe,
    () => changeOf(viewerId, kind, id),
    () => undefined
  );
}

/**
 * Changes still on their way (#674). You can open another page
 * meanwhile, so they are kept here and not in the card you pressed. `shown`
 * is the latest click's value until that click is answered; the entry stays
 * while any request for the item runs.
 */
type Guess<T> = { shown: { value: T } | null; click: number; running: number };
const guesses = new Map<string, Guess<unknown>>();
let clicks = 0;

/** Shows `value` at once. Returns the click, for `endGuess`. */
export function startGuess<K extends keyof Changes>(viewerId: string | null, kind: K, id: string, value: Changes[K]) {
  const click = ++clicks;
  if (!viewerId) return click;
  const key = keyOf(viewerId, kind, id);
  guesses.set(key, { shown: { value }, click, running: (guesses.get(key)?.running ?? 0) + 1 });
  listeners.forEach((listener) => listener());
  return click;
}

/** The click was answered. Whether it was the latest one, which ends the guess. */
export function endGuess(viewerId: string | null, kind: keyof Changes, id: string, click: number) {
  const key = keyOf(viewerId ?? "", kind, id);
  const guess = guesses.get(key);
  if (!guess) return true;
  const isLatest = guess.click === click;
  if (guess.running === 1) guesses.delete(key);
  else guesses.set(key, { ...guess, shown: isLatest ? null : guess.shown, running: guess.running - 1 });
  listeners.forEach((listener) => listener());
  return isLatest;
}

export function guessOf<K extends keyof Changes>(viewerId: string | null, kind: K, id: string) {
  return viewerId ? (guesses.get(keyOf(viewerId, kind, id)) as Guess<Changes[K]> | undefined) : undefined;
}

/** Your change to an item that isn't answered yet, or `undefined`. */
export function useGuess<K extends keyof Changes>(viewerId: string | null, kind: K, id: string) {
  return useSyncExternalStore(
    subscribe,
    () => guessOf(viewerId, kind, id),
    () => undefined
  );
}
