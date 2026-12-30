"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { StreamEvent, UnreadCounts } from "@aresocial/shared/api";
import { messageSender } from "@/lib/messages/outbox";

/**
 * The tab's live connection (#59, #340): one `EventSource` on `/api/stream`
 * for the whole site. It keeps the unread counts for the header and passes
 * events (new messages, deletions, reads) to whichever screen listens.
 *
 * When the stream drops it reconnects with a growing delay (1 s up to a
 * minute), and meanwhile checks `/api/unread` every 60 s so the badges
 * don't go stale. Coming back to the tab checks once and reconnects if
 * needed. Signed out, it does nothing.
 *
 * The stream never repeats what was sent while it was down, so after every
 * possible gap screens are asked to catch up (`useCatchUp`, #377): when the
 * stream opens, on return to the tab (a stream can be dead without the
 * browser noticing) and with each 60 s check.
 *
 * `unreachable` says that what's on screen may be out of date (#604): the
 * browser went offline, or the stream was down for a minute and that 60 s
 * check failed too. The stream alone proves nothing: it is also refused with
 * too many tabs open. For guests only the browser's word counts.
 */

export const FALLBACK_POLL_MS = 60_000;
const MAX_BACKOFF_MS = 60_000;
/** A check without an answer by then has failed. */
const CHECK_TIMEOUT_MS = 10_000;
/** Two of the server's 25 s pings missed, with some room: the stream is dead, though the browser hasn't noticed. */
const SILENCE_MS = 60_000;
/** Joins triggers that come together, and gives a new stream time to subscribe on the server. */
const CATCH_UP_DELAY_MS = 300;
/** After a drop: spreads the tabs that a deploy disconnected all at once. */
const RECONNECT_SPREAD_MS = 2_000;
const EVENT_TYPES: StreamEvent["type"][] = ["message", "message-deleted", "read", "unread"];

type Listener = (event: StreamEvent) => void;
type Realtime = {
  counts: UnreadCounts;
  /** Live: the stream is open. */
  connected: boolean;
  /** AreSocial can't be reached, or couldn't be until now. */
  unreachable: boolean;
  subscribe: (listener: Listener) => () => void;
  /**
   * Calls `listener` after a possible gap. Also right away, unless the stream's first connection is still
   * to come: a page shown by Back is an old copy (#379), and without a stream nothing else would refresh it.
   */
  subscribeCatchUp: (listener: () => void) => () => void;
  /** Goes up at every possible gap: the same number twice means no event was missed in between. */
  gapCount: () => number;
};

const NO_COUNTS: UnreadCounts = { messages: 0, notifications: 0 };
const RealtimeContext = createContext<Realtime>({
  counts: NO_COUNTS,
  connected: false,
  unreachable: false,
  subscribe: () => () => {},
  subscribeCatchUp: () => () => {},
  gapCount: () => 0,
});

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
  const [unreachable, setUnreachable] = useState(false);
  const listeners = useRef(new Set<Listener>());
  const [subscribe] = useState(() => (listener: Listener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  });

  const catchUps = useRef(new Set<() => void>());
  const gaps = useRef(0);
  const [subscribeCatchUp] = useState(() => (listener: () => void) => {
    catchUps.current.add(listener);
    if (gaps.current > 0) listener();
    return () => {
      catchUps.current.delete(listener);
    };
  });
  const [gapCount] = useState(() => () => gaps.current);

  useEffect(() => {
    if (enabled) return;
    const update = () => setUnreachable(!navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      setUnreachable(false);
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let source: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let poll: ReturnType<typeof setInterval> | undefined;
    let silence: ReturnType<typeof setTimeout> | undefined;
    let backoff = 1_000;
    let dropped = false;
    let catchUpTimer: ReturnType<typeof setTimeout> | undefined;
    let catchUpAt = Infinity;

    /** One catch-up for triggers that come together, at the earliest time asked for. */
    const catchUp = (delay = CATCH_UP_DELAY_MS) => {
      const at = Date.now() + delay;
      if (at >= catchUpAt) return;
      clearTimeout(catchUpTimer);
      catchUpAt = at;
      catchUpTimer = setTimeout(() => {
        catchUpAt = Infinity;
        // A hidden tab catches up when it's shown again.
        if (document.visibilityState !== "visible") return;
        for (const listener of catchUps.current) listener();
      }, delay);
    };

    const take = (next: UnreadCounts) => setState((prev) => ({ ...prev, counts: next }));

    /** False when AreSocial couldn't be reached. */
    const check = async () => {
      try {
        const res = await fetch("/api/unread", { cache: "no-store", signal: AbortSignal.timeout(CHECK_TIMEOUT_MS) });
        // Signed out in another tab: stop.
        if (res.status === 401) {
          stop();
          return true;
        }
        if (res.ok) take((await res.json()) as UnreadCounts);
        if (res.status >= 500) return false;
        setUnreachable(false);
        return true;
      } catch {
        // Offline or a deploy in progress: the next check or reconnect catches up.
        return false;
      }
    };

    /** Drops the stream and reconnects, with our own backoff instead of the browser's. */
    const drop = () => {
      clearTimeout(silence);
      source?.close();
      source = null;
      dropped = true;
      gaps.current++;
      setConnected(false);
      if (stopped) return;
      if (!poll) {
        poll = setInterval(async () => {
          catchUp();
          // `poll` is gone if the stream came back during the check.
          if (!(await check()) && poll) setUnreachable(true);
        }, FALLBACK_POLL_MS);
      }
      retry = setTimeout(connect, backoff);
      backoff = Math.min(backoff * 2, MAX_BACKOFF_MS);
    };

    const heard = () => {
      clearTimeout(silence);
      silence = setTimeout(drop, SILENCE_MS);
    };

    const connect = () => {
      clearTimeout(retry);
      if (stopped || source) return;
      source = new EventSource("/api/stream");
      heard();
      source.addEventListener("ping", heard);
      source.onopen = () => {
        heard();
        backoff = 1_000;
        clearInterval(poll);
        poll = undefined;
        gaps.current++;
        setConnected(true);
        setUnreachable(false);
        messageSender.wake();
        catchUp(CATCH_UP_DELAY_MS + (dropped ? Math.random() * RECONNECT_SPREAD_MS : 0));
      };
      source.onerror = drop;
      for (const type of EVENT_TYPES) {
        source.addEventListener(type, (e) => {
          heard();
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

    /** Catches up on anything missed, and reconnects if needed. */
    const resume = () => {
      void check();
      messageSender.wake();
      gaps.current++;
      catchUp();
      if (!source) {
        backoff = 1_000;
        connect();
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") resume();
    };
    const onOffline = () => {
      setUnreachable(true);
      if (source) drop();
    };

    function stop() {
      stopped = true;
      clearTimeout(retry);
      clearInterval(poll);
      poll = undefined;
      clearTimeout(silence);
      clearTimeout(catchUpTimer);
      source?.close();
      source = null;
      setConnected(false);
      setUnreachable(false);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", onOffline);
    }

    connect();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", resume);
    window.addEventListener("offline", onOffline);
    return stop;
  }, [enabled]);

  const value: Realtime = {
    counts,
    connected,
    unreachable,
    subscribe,
    subscribeCatchUp,
    gapCount,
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

/**
 * Loads what this screen may have missed: `load` runs after every possible
 * gap in the stream, one at a time, and again if another gap comes meanwhile.
 * A failed load is tried again at the next gap, or after a minute. Returns a
 * function that runs it now.
 */
export function useCatchUp(load: () => Promise<void>) {
  const { subscribeCatchUp } = useContext(RealtimeContext);
  const latest = useRef(load);
  useEffect(() => {
    latest.current = load;
  });
  const [runner] = useState(() => {
    let mounted = false;
    let running = false;
    let again = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const run = async () => {
      clearTimeout(retry);
      if (running) {
        again = true;
        return;
      }
      running = true;
      try {
        do {
          again = false;
          await latest.current();
        } while (again && mounted);
      } catch {
        if (!mounted) return;
        // Offline or a deploy in progress: what's on screen stays.
        retry = setTimeout(() => {
          if (document.visibilityState === "visible") void run();
        }, FALLBACK_POLL_MS);
      } finally {
        running = false;
      }
    };
    return {
      run: () => void run(),
      start: () => {
        mounted = true;
      },
      stop: () => {
        mounted = false;
        clearTimeout(retry);
      },
    };
  });
  useEffect(() => {
    runner.start();
    const unsubscribe = subscribeCatchUp(runner.run);
    return () => {
      unsubscribe();
      runner.stop();
    };
  }, [subscribeCatchUp, runner]);
  return runner.run;
}
