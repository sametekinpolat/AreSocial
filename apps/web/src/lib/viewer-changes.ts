import { useSyncExternalStore } from "react";
import type { VoteState } from "@/lib/votes";

/**
 * Your votes and saves in this tab (#379). Next shows a visited page from the
 * data it fetched before when you go Back, and feeds keep the posts loaded
 * further down (#167), so what you did since then has to come from here.
 *
 * Both sides carry the server's time: data when it was read (`asOf`, see
 * `lib/dated.ts`), a change when it was stored (`at`). The newest wins, so a
 * page loaded after you voted on your phone is never overruled. The map holds
 * one small entry per item and ends with the tab.
 */

export type Changes = { vote: VoteState; saved: boolean };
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
