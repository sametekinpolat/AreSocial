import * as SecureStore from "expo-secure-store";
import { withTimeLimit } from "@/lib/secure-tokens";

/**
 * Recent searches (#268), kept on this device only, newest first. Stored
 * with the device's secure storage, the only key-value store the app has;
 * a handful of short strings fits well under its size limit. They belong to
 * whoever is using the app: when a session ends they are deleted (#430).
 */
const KEY = "aresocial.recent-searches";
export const RECENT_MAX = 8;

/** Where the query cache keeps the list. */
export const recentSearchesKey = ["search", "recent"] as const;

/** One call at a time: the phone may otherwise answer a read before the delete that came first. */
let lastCall: Promise<unknown> = Promise.resolve();
function inOrder<T>(call: () => Promise<T>): Promise<T> {
  const run = lastCall.then(call);
  lastCall = run.catch(() => {});
  return run;
}

/** The saved list is an ended session's and must not be shown, because it isn't deleted yet. */
let forgotten = false;

async function deleteList() {
  try {
    await withTimeLimit(SecureStore.deleteItemAsync(KEY));
    forgotten = false;
  } catch {
    forgotten = true;
  }
}

/** Deletes the list of a session that ended (#430). Never throws; a list the phone won't delete stays hidden. */
export function forgetRecentSearches(): Promise<void> {
  forgotten = true;
  return inOrder(deleteList);
}

/** Tries again when the phone refused to delete the list. */
export async function finishForgetting(): Promise<void> {
  if (forgotten) await inOrder(deleteList);
}

export function readRecentSearches(): Promise<string[]> {
  return inOrder(async () => {
    if (forgotten) return [];
    try {
      const raw = await withTimeLimit(SecureStore.getItemAsync(KEY));
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((q): q is string => typeof q === "string").slice(0, RECENT_MAX) : [];
    } catch {
      return [];
    }
  });
}

/** Puts `q` first, without repeating it (case ignored), keeping the newest few. */
export function withRecent(list: string[], q: string): string[] {
  const query = q.trim();
  if (!query) return list;
  return [query, ...list.filter((s) => s.toLowerCase() !== query.toLowerCase())].slice(0, RECENT_MAX);
}

export function writeRecentSearches(list: string[]): Promise<void> {
  return inOrder(async () => {
    try {
      if (list.length === 0) await withTimeLimit(SecureStore.deleteItemAsync(KEY));
      else await withTimeLimit(SecureStore.setItemAsync(KEY, JSON.stringify(list)));
      forgotten = false;
    } catch {
      // Recent searches are a convenience; failing to save them changes nothing else.
    }
  });
}
