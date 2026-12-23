import * as SecureStore from "expo-secure-store";

/**
 * Recent searches (#268), kept on this device only, newest first. Stored
 * with the device's secure storage, the only key-value store the app has;
 * a handful of short strings fits well under its size limit.
 */
const KEY = "aresocial.recent-searches";
export const RECENT_MAX = 8;

export async function readRecentSearches(): Promise<string[]> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((q): q is string => typeof q === "string").slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}

/** Puts `q` first, without repeating it (case ignored), keeping the newest few. */
export function withRecent(list: string[], q: string): string[] {
  const query = q.trim();
  if (!query) return list;
  return [query, ...list.filter((s) => s.toLowerCase() !== query.toLowerCase())].slice(0, RECENT_MAX);
}

export async function writeRecentSearches(list: string[]) {
  try {
    if (list.length === 0) await SecureStore.deleteItemAsync(KEY);
    else await SecureStore.setItemAsync(KEY, JSON.stringify(list));
  } catch {
    // Recent searches are a convenience; failing to save them changes nothing else.
  }
}
