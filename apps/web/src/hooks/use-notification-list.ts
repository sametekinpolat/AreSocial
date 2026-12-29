"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { NotificationFilter } from "@aresocial/shared/validations/api";
import { getNotificationsAction, markAllReadAction, markReadAction, type NotificationPage } from "@/actions/notifications";
import { useCatchUp, useStreamEvents } from "@/components/realtime-provider";
import { appendPage } from "@/hooks/use-infinite-feed";
import { useSend } from "@/hooks/use-send";
import { callAction } from "@/lib/call-action";
import { countNew, remainingChanges, withChanges, withOlder, type Change } from "@/lib/notification-changes";

/** An event in a large community signals every member at once: spreads their loads. */
const LOAD_SPREAD_MS = 2_000;
const NONE: ReadonlySet<number> = new Set();
const NOTHING_LOADED = { load: 0, count: 0 };

/** The `createdAt` of the oldest row loaded. */
const oldest = (page: NotificationPage) => page.items.at(-1)?.createdAt;

/** Runs before paint in the browser; the server has no layout. */
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * The notifications page's list (#380). It loads again when the unread counts
 * change and after every gap in the live stream, while the tab is visible,
 * and takes new data from the server render (pressing the bell). What the
 * reader did meanwhile stays; a failed load leaves the list as it is. Older
 * rows (#475) load on request, and again with the rest. Another `filter`
 * starts the list over.
 */
export function useNotificationList(filter: NotificationFilter, initial: NotificationPage) {
  const [state, setState] = useState(
    (): State => ({ initial, filter, page: initial, changes: [], now: Date.now(), added: NOTHING_LOADED, older: NOTHING_LOADED, error: null })
  );
  let current = state;
  if (state.initial !== initial) {
    current =
      state.filter === filter
        ? { ...take(state, withOlder(state.page, initial), NONE), initial }
        : { ...take(state, initial, NONE), initial, filter, added: NOTHING_LOADED, older: NOTHING_LOADED, error: null };
    setState(current);
  }

  const latest = useRef(current);
  useEffect(() => {
    latest.current = current;
  });

  const container = useRef<HTMLDivElement>(null);
  const keepPlace = useKeepPlace(container, current.page);

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const load = useCatchUp(async () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    for (;;) {
      const savedBefore = new Set(latest.current.changes.filter((c) => c.saved).map((c) => c.key));
      const { filter, page } = latest.current;
      const since = oldest(page);
      // eslint-disable-next-line no-restricted-syntax -- useCatchUp catches it and tries again
      const result = await getNotificationsAction({ filter, since });
      // The session ended: the next page says so.
      if (!result) return;
      if (!result.ok) throw new Error(result.error);
      const isSame = (s: State) => s.filter === filter && oldest(s.page) === since;
      // Another filter or older rows came meanwhile: this answer is for the list before.
      if (!isSame(latest.current)) continue;
      keepPlace();
      setState((s) => (isSame(s) ? take(s, result.data, savedBefore) : s));
      return;
    }
  });
  // The server render has the first batch only: the older rows kept under it load again too.
  const rendered = useRef(initial);
  useEffect(() => {
    if (rendered.current === initial) return;
    rendered.current = initial;
    if (latest.current.page.items.length > initial.items.length) load();
  }, [initial, load]);
  useStreamEvents((event) => {
    if (event.type !== "unread" || timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = undefined;
      // A hidden tab catches up when it's shown again.
      if (document.visibilityState === "visible") load();
    }, Math.random() * LOAD_SPREAD_MS);
  });
  useEffect(() => () => clearTimeout(timer.current), []);

  const keys = useRef(0);
  const add = (change: { id: string; inviteStatus?: "ACCEPTED" | "REJECTED" } | { upTo: string }, saved: boolean) => {
    const key = ++keys.current;
    setState((s) => ({ ...s, changes: [...s.changes, { ...change, key, saved }] }));
    return key;
  };
  const [, sendChange] = useSend();
  /** Shows the change at once; it goes away again when it can't be saved. */
  const save = (change: { id: string } | { upTo: string }, action: () => Promise<void>) => {
    const key = add(change, false);
    sendChange(async () => {
      const failed = await callAction(action);
      setState((s) => ({
        ...s,
        changes: failed ? s.changes.filter((c) => c.key !== key) : s.changes.map((c) => (c.key === key ? { ...c, saved: true } : c)),
      }));
    });
  };

  const [isLoadingOlder, sendOlder] = useSend();
  const showOlder = () => {
    const cursor = current.page.nextCursor;
    if (!cursor || isLoadingOlder) return;
    sendOlder(async () => {
      const result = await callAction(() => getNotificationsAction({ filter, cursor }));
      setState((s) => {
        // Skip the batch if the list changed while it was loading.
        if (s.filter !== filter || s.page.nextCursor !== cursor) return s;
        if (!result?.ok) return { ...s, error: result?.error ?? "Log in again to see older notifications." };
        const { items, nextCursor } = result.data;
        return {
          ...s,
          page: { ...s.page, items: appendPage(s.page.items, items), nextCursor },
          older: { load: s.older.load + 1, count: items.length },
          error: null,
        };
      });
    });
  };

  const { items, unread } = withChanges(current.page, current.changes);
  return {
    items,
    unread,
    /** When the list was loaded, for its age groups. */
    now: current.now,
    /** Unread ones the last load added at the top. */
    added: current.added,
    hasOlder: current.page.nextCursor !== null,
    showOlder,
    isLoadingOlder,
    /** Why older ones didn't load. */
    olderError: current.error,
    /** What "Show older" added last. */
    older: current.older,
    /** For the element around the rows. */
    container,
    markRead: (id: string) => {
      if (items.find((n) => n.id === id)?.isRead === false) save({ id }, () => markReadAction(id));
    },
    markAllRead: () => {
      const upTo = current.page.newest;
      if (upTo) save({ upTo }, () => markAllReadAction(upTo));
    },
    /** The answer is already saved, and answering reads the notification. */
    inviteAnswered: (id: string, inviteStatus: "ACCEPTED" | "REJECTED") => void add({ id, inviteStatus }, true),
  };
}

type Loaded = { load: number; count: number };
type State = {
  initial: NotificationPage;
  filter: NotificationFilter;
  page: NotificationPage;
  changes: Change[];
  now: number;
  added: Loaded;
  older: Loaded;
  error: string | null;
};

function take(state: State, page: NotificationPage, savedBefore: ReadonlySet<number>): State {
  return {
    ...state,
    page,
    changes: remainingChanges(state.changes, page, savedBefore),
    now: Date.now(),
    added: { load: state.added.load + 1, count: countNew(state.page.items, page.items) },
  };
}

/**
 * New rows at the top push the others down. Most browsers keep the page where
 * a reader has scrolled to; this does it where they can't (Safari). Returns
 * the function to call right before new rows are shown.
 */
function useKeepPlace(container: React.RefObject<HTMLElement | null>, page: NotificationPage) {
  const held = useRef<{ row: Element; top: number } | null>(null);
  useBrowserLayoutEffect(() => {
    const place = held.current;
    held.current = null;
    if (!place?.row.isConnected) return;
    window.scrollBy({ top: place.row.getBoundingClientRect().top - place.top, behavior: "instant" });
  }, [page]);
  return () => {
    if (window.scrollY <= 0 || CSS.supports("overflow-anchor", "auto")) return;
    const row = [...(container.current?.querySelectorAll("li") ?? [])].find((li) => li.getBoundingClientRect().top >= 0);
    held.current = row ? { row, top: row.getBoundingClientRect().top } : null;
  };
}
