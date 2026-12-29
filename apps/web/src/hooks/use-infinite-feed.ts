"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { callAction } from "@/lib/call-action";
import type { Page } from "@aresocial/shared/api";
import type { ServiceResult } from "@aresocial/shared/result";
import { useSend } from "@/hooks/use-send";

type Item = { id: string };
type Loaded<T> = { items: T[]; nextCursor: string | null };

/**
 * Feeds loaded past the first batch, by feed key, with the reader's scroll
 * position, so going back to a feed shows what was loaded before and where
 * the reader was (#167). Lives for the tab's session only.
 */
const loadedFeeds = new Map<string, Loaded<Item> & { scrollY: number }>();

/**
 * Whether the page being shown came from Back or Forward. Any click (a
 * link, a button that navigates) clears it, so opening a feed afresh never
 * brings back an old list. No timers: a slow server render after Back
 * still counts.
 *
 * The Navigation API's `navigate` event comes first, before the router
 * handles the step: the router can render the cached page synchronously
 * inside its own `popstate` listener, before ours would run. `popstate` is
 * the fallback for browsers without it.
 */
let fromHistory = false;
type TraverseEvent = Event & { navigationType?: string };
if (typeof window !== "undefined") {
  const navigation = (window as { navigation?: EventTarget }).navigation;
  if (navigation) {
    navigation.addEventListener("navigate", (event) => {
      const type = (event as TraverseEvent).navigationType;
      // The router also replaces the address of the page it just showed, before a slow render of it (#379).
      if (type !== "replace") fromHistory = type === "traverse";
    });
  } else {
    window.addEventListener("popstate", () => {
      fromHistory = true;
    });
  }
  document.addEventListener(
    "click",
    () => {
      fromHistory = false;
    },
    { capture: true }
  );
}

/** The feeds on screen, told when one of their items changes. */
const onScreen = new Set<(viewerId: string, id: string, now: Item | null) => void>();

/** `items` with one of them as it is `now`, or without it. */
export function changeItem<T extends Item>(items: T[], id: string, now: Item | null): T[] {
  if (!items.some((item) => item.id === id)) return items;
  return now ? items.map((item) => (item.id === id ? { ...item, ...now } : item)) : items.filter((item) => item.id !== id);
}

/**
 * Shows an edit or a deletion (`null`) in every feed this tab has loaded
 * for the viewer, on screen or kept for Back (#362). The server sends only
 * the first batch again after a change, so later batches would stay as they were.
 */
export function changeLoadedItem(viewerId: string, id: string, now: Item | null) {
  for (const [key, feed] of loadedFeeds) {
    if (key.startsWith(`${viewerId}:`)) loadedFeeds.set(key, { ...feed, items: changeItem(feed.items, id, now) });
  }
  onScreen.forEach((change) => change(viewerId, id, now));
}

type Restored<T> = Loaded<T> & { scrollY: number };

/** What this feed had loaded, if Back or Forward brought the reader to it. */
function loadedBefore<T extends Item>(key: string): Restored<T> | null {
  return ((fromHistory && loadedFeeds.get(key)) || null) as unknown as Restored<T> | null;
}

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
 * - A fresh batch without a cursor is the whole feed, so nothing older is kept.
 */
export function mergeFirstPage<T extends Item>(shown: Loaded<T>, first: Page<T>): Loaded<T> {
  if (first.nextCursor === null) return { items: first.items, nextCursor: null };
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
 * Infinite scroll over a cursor-paged feed (#167). `feed` names the feed
 * and its sort: when it changes the list starts over. So does another
 * account in the same tab, whose votes and saves aren't these (#379). `first`
 * is the server-rendered first batch; `load` fetches the batch after a cursor.
 */
export function useInfiniteFeed<T extends Item>(
  feed: string,
  first: Page<T>,
  load: (cursor: string) => Promise<ServiceResult<Page<T>>>
) {
  const key = `${useSession().data?.user?.id ?? ""}:${feed}`;
  const [restored, setRestored] = useState(() => loadedBefore<T>(key));
  const [state, setState] = useState(() => ({
    key,
    first,
    ...(restored ? mergeFirstPage(restored, first) : { items: first.items, nextCursor: first.nextCursor }),
  }));
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(0);
  const [isPending, send] = useSend();

  // A new feed or sort starts over, unless Back or Forward brought it back (#420);
  // a fresh first batch of the same feed is merged in.
  let current = state;
  if (state.key !== key || state.first !== first) {
    const shown = state.key === key ? state : loadedBefore<T>(key);
    current = { key, first, ...(shown ? mergeFirstPage(shown, first) : { items: first.items, nextCursor: first.nextCursor }) };
    setState(current);
    if (state.key !== key) {
      setRestored(shown as Restored<T> | null);
      setError(null);
      setAdded(0);
    }
  }

  // Back on a restored feed: return to where the reader was, once the
  // restored posts are on the page and before the browser paints.
  useLayoutEffect(() => {
    if (restored && restored.scrollY > 0) window.scrollTo(0, restored.scrollY);
  }, [restored]);

  useEffect(() => {
    const saved = loadedFeeds.get(key);
    loadedFeeds.set(key, { items: state.items, nextCursor: state.nextCursor, scrollY: saved?.scrollY ?? 0 });
  }, [key, state.items, state.nextCursor]);

  useEffect(() => {
    const change = (viewerId: string, id: string, now: Item | null) => {
      if (key.startsWith(`${viewerId}:`)) setState((prev) => ({ ...prev, items: changeItem(prev.items, id, now) }));
    };
    onScreen.add(change);
    return () => void onScreen.delete(change);
  }, [key]);

  // Remember the scroll position while this feed is on screen. A layout effect
  // stops listening before the next page scrolls to the top: a plain effect
  // can stop later, and then the top was remembered as the reader's place (#379).
  useLayoutEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const saved = loadedFeeds.get(key);
        if (saved) saved.scrollY = window.scrollY;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, [key]);

  const more = () => {
    const cursor = current.nextCursor;
    if (!cursor || isPending) return;
    send(async () => {
      const result = await callAction(() => load(cursor));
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
