"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { StreamEvent, UnreadCounts } from "@aresocial/shared/api";

/**
 * The tab's live connection (#59, #340): one `EventSource` on `/api/stream`
 * for the whole site. It keeps the unread counts for the header and passes
 * events (new messages, deletions, reads) to whichever screen listens.
 *
 * When the stream drops it reconnects with a growing delay (1 s up to a
 * minute), and meanwhile checks `/api/unread` every 60 s so the badges
 * don't go stale. Coming back to the tab checks once and reconnects if
 * needed. Signed out, it does nothing.
 */

export const FALLBACK_POLL_MS = 60_000;
const MAX_BACKOFF_MS = 60_000;
const EVENT_TYPES: StreamEvent["type"][] = ["message", "message-deleted", "read", "unread"];

type Listener = (event: StreamEvent) => void;
type Realtime = {
  counts: UnreadCounts;
  /** Live: the stream is open. */
  connected: boolean;
  subscribe: (listener: Listener) => () => void;
};

const NO_COUNTS: UnreadCounts = { messages: 0, notifications: 0 };
const RealtimeContext = createContext<Realtime>({ counts: NO_COUNTS, connected: false, subscribe: () => () => {} });

export function RealtimeProvider({
  initial,
  enabled,
  children,
}: {
  /** Counts from the server render; taken again whenever the layout re-renders. */
  initial: UnreadCounts;
  enabled: boolean;
  children: React.ReactNode;
}) {
  const [state, setState] = useState({ initial, counts: initial });
  let counts = state.counts;
  if (state.initial.messages !== initial.messages || state.initial.notifications !== initial.notifications) {
    counts = initial;
    setState({ initial, counts: initial });
  }
  const [connected, setConnected] = useState(false);
  const listeners = useRef(new Set<Listener>());
  const [subscribe] = useState(() => (listener: Listener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  });

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let source: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let poll: ReturnType<typeof setInterval> | undefined;
    let backoff = 1_000;

    const take = (next: UnreadCounts) => setState((prev) => ({ ...prev, counts: next }));

    const check = async () => {
      try {
        const res = await fetch("/api/unread", { cache: "no-store" });
        // Signed out in another tab: stop.
        if (res.status === 401) return stop();
        if (res.ok) take((await res.json()) as UnreadCounts);
      } catch {
        // Offline or a deploy in progress: the next check or reconnect catches up.
      }
    };

    const connect = () => {
      clearTimeout(retry);
      if (stopped || source) return;
      source = new EventSource("/api/stream");
      source.onopen = () => {
        backoff = 1_000;
        clearInterval(poll);
        poll = undefined;
        setConnected(true);
      };
      source.onerror = () => {
        // Take reconnecting over from the browser, with our own backoff.
        source?.close();
        source = null;
        setConnected(false);
        if (stopped) return;
        if (!poll) poll = setInterval(check, FALLBACK_POLL_MS);
        retry = setTimeout(connect, backoff);
        backoff = Math.min(backoff * 2, MAX_BACKOFF_MS);
      };
      for (const type of EVENT_TYPES) {
        source.addEventListener(type, (e) => {
          let event: StreamEvent;
          try {
            event = JSON.parse((e as MessageEvent<string>).data) as StreamEvent;
          } catch {
            return;
          }
          if (event.type === "unread") take(event.counts);
          for (const listener of listeners.current) listener(event);
        });
      }
    };

    // Coming back to the tab: catch up on anything missed while it slept, and reconnect if needed.
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      void check();
      if (!source) {
        backoff = 1_000;
        connect();
      }
    };

    function stop() {
      stopped = true;
      clearTimeout(retry);
      clearInterval(poll);
      source?.close();
      source = null;
      setConnected(false);
      document.removeEventListener("visibilitychange", onVisible);
    }

    connect();
    document.addEventListener("visibilitychange", onVisible);
    return stop;
  }, [enabled]);

  const value: Realtime = {
    counts,
    connected,
    subscribe,
  };
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

/** Unread counts and whether the stream is live. */
export function useRealtime() {
  return useContext(RealtimeContext);
}

/** Calls `handler` for every live event while mounted. */
export function useStreamEvents(handler: Listener) {
  const { subscribe } = useContext(RealtimeContext);
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => subscribe((event) => latest.current(event)), [subscribe]);
}
