"use client";

import { useEffect, useState, useTransition } from "react";
import type { Page } from "@aresocial/shared/api";
import type { ServiceResult } from "@aresocial/shared/result";

type Item = { id: string };
type Loaded<T> = { items: T[]; nextCursor: string | null };

/**
 * Feeds loaded past the first batch, by feed key, so going back to a feed
 * shows what was loaded before (#167). Lives for the tab's session only.
 */
const loadedFeeds = new Map<string, Loaded<Item>>();

/** When the last back/forward navigation happened. */
let poppedAt = 0;
if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    poppedAt = Date.now();
  });
}
const BACK_WINDOW_MS = 3_000;

/** Appends `more`, leaving out anything already shown. */
export function appendPage<T extends Item>(items: T[], more: T[]): T[] {
  const seen = new Set(items.map((item) => item.id));
  return [...items, ...more.filter((item) => !seen.has(item.id))];
}

/**
 * The list after the server sent a fresh first batch (a new post, an edit,
 * a deletion) while more batches were loaded:
 *
 * - The fresh batch replaces the old one, so new, edited and deleted posts
 *   show up as they are now.
 * - Loaded posts that rank after the fresh batch stay, with their cursor,
 *   so the reader keeps their place and nothing falls into a gap.
 * - If none of the old posts are in the fresh batch, the feed starts over.
 */
export function mergeFirstPage<T extends Item>(shown: Loaded<T>, first: Page<T>): Loaded<T> {
  const firstIds = new Set(first.items.map((item) => item.id));
  let last = -1;
  shown.items.forEach((item, i) => {
    if (firstIds.has(item.id)) last = i;
  });
  if (last === -1) return { items: first.items, nextCursor: first.nextCursor };
  const tail = shown.items.slice(last + 1).filter((item) => !firstIds.has(item.id));
  return { items: [...first.items, ...tail], nextCursor: tail.length ? shown.nextCursor : first.nextCursor };
}

/**
 * Infinite scroll over a cursor-paged feed (#167). `key` names the feed
 * and its sort: when it changes the list starts over. `first` is the
 * server-rendered first batch; `load` fetches the batch after a cursor.
 */
export function useInfiniteFeed<T extends Item>(
  key: string,
  first: Page<T>,
  load: (cursor: string) => Promise<ServiceResult<Page<T>>>
) {
  const [state, setState] = useState(() => {
    const cached = loadedFeeds.get(key) as Loaded<T> | undefined;
    const back = cached && Date.now() - poppedAt < BACK_WINDOW_MS;
    return { key, first, ...(back ? mergeFirstPage(cached, first) : { items: first.items, nextCursor: first.nextCursor }) };
  });
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(0);
  const [isPending, startTransition] = useTransition();

  // A new feed or sort starts over; a fresh first batch of the same feed is merged in.
  let current = state;
  if (state.key !== key || state.first !== first) {
    current =
      state.key !== key
        ? { key, first, items: first.items, nextCursor: first.nextCursor }
        : { key, first, ...mergeFirstPage(state, first) };
    setState(current);
    if (state.key !== key) {
      setError(null);
      setAdded(0);
    }
  }

  useEffect(() => {
    loadedFeeds.set(key, { items: state.items, nextCursor: state.nextCursor });
  }, [key, state.items, state.nextCursor]);

  const more = () => {
    const cursor = current.nextCursor;
    if (!cursor || isPending) return;
    startTransition(async () => {
      const result = await load(cursor);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setError(null);
      setAdded(result.data.items.length);
      setState((prev) =>
        // Skip the batch if the feed changed while it was loading.
        prev.key !== key || prev.nextCursor !== cursor
          ? prev
          : { ...prev, items: appendPage(prev.items, result.data.items), nextCursor: result.data.nextCursor }
      );
    });
  };

  const remove = (id: string) =>
    setState((prev) => ({ ...prev, items: prev.items.filter((item) => item.id !== id) }));

  return {
    items: current.items,
    hasMore: current.nextCursor !== null,
    isPending,
    error,
    /** How many posts the last batch added, for screen readers. */
    added,
    more,
    remove,
  };
}
