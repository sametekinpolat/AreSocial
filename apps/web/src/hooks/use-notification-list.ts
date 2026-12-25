"use client";

import { startTransition, useEffect, useLayoutEffect, useRef, useState } from "react";
import { getNotificationsAction, markAllReadAction, markReadAction, type NotificationPage } from "@/actions/notifications";
import { useCatchUp, useStreamEvents } from "@/components/realtime-provider";
import { callAction } from "@/lib/call-action";
import { countNew, remainingChanges, withChanges, type Change } from "@/lib/notification-changes";

/** An event in a large community signals every member at once: spreads their loads. */
const LOAD_SPREAD_MS = 2_000;
const NONE: ReadonlySet<number> = new Set();

/** Runs before paint in the browser; the server has no layout. */
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * The notifications page's list (#380). It loads again when the unread counts
 * change and after every gap in the live stream, while the tab is visible,
 * and takes new data from the server render (pressing the bell). What the
 * reader did meanwhile stays; a failed load leaves the list as it is.
 */
export function useNotificationList(initial: NotificationPage) {
  const [state, setState] = useState(() => ({ initial, page: initial, changes: [] as Change[], now: Date.now(), added: { load: 0, count: 0 } }));
  let current = state;
  if (state.initial !== initial) {
    current = { ...take(state, initial, NONE), initial };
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
    const savedBefore = new Set(latest.current.changes.filter((c) => c.saved).map((c) => c.key));
    // eslint-disable-next-line no-restricted-syntax -- useCatchUp catches it and tries again
    const page = await getNotificationsAction();
    // The session ended: the next page says so.
    if (!page) return;
    keepPlace();
    setState((s) => take(s, page, savedBefore));
  });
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
  /** Shows the change at once; it goes away again when it can't be saved. */
  const save = (change: { id: string } | { upTo: string }, action: () => Promise<void>) => {
    const key = add(change, false);
    startTransition(async () => {
      const failed = await callAction(action);
      setState((s) => ({
        ...s,
        changes: failed ? s.changes.filter((c) => c.key !== key) : s.changes.map((c) => (c.key === key ? { ...c, saved: true } : c)),
      }));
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
    /** For the element around the rows. */
    container,
    markRead: (id: string) => {
      if (items.find((n) => n.id === id)?.isRead === false) save({ id }, () => markReadAction(id));
    },
    markAllRead: () => {
      const upTo = items[0]?.createdAt;
      if (upTo) save({ upTo }, () => markAllReadAction(upTo));
    },
    /** The answer is already saved, and answering reads the notification. */
    inviteAnswered: (id: string, inviteStatus: "ACCEPTED" | "REJECTED") => void add({ id, inviteStatus }, true),
  };
}

type State = { initial: NotificationPage; page: NotificationPage; changes: Change[]; now: number; added: { load: number; count: number } };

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
