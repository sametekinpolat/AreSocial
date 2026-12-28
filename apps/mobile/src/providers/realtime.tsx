import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import { fetch as expoFetch } from "expo/fetch";
import { useQueryClient } from "@tanstack/react-query";
import type { StreamEvent } from "@aresocial/shared/api";
import { applyStreamEvent, messageKeys, messageSender, setUnreadCounts } from "@/hooks/use-messages";
import { api } from "@/lib/api";
import { buildRefused, useAppUpdate } from "@/lib/app-update";
import { startLiveStream, type StreamFetch } from "@/lib/live-stream";
import { isAboutOpenConversation, openConversation, setStreamLive, streamLive } from "@/lib/open-conversation";
import { onPushReceived } from "@/lib/push";
import { useSession } from "@/providers/session";

/**
 * The app's live connection (#341), like the web's (#340): one stream while
 * the app isn't in the background and you're signed in (an iPhone's Control
 * Centre or app switcher doesn't close it). It closes in the background,
 * where pushes take over, and opens again when you come back, after one check
 * of the counts. While it can't connect, the counts come from `/me/unread`
 * every 60 s. Events go into the query cache; screens can also listen with
 * `useStreamEvents`.
 *
 * The stream never repeats what was sent while it was down, so screens are
 * asked to catch up (`useCatchUp`, #378) on return to the app, when the
 * stream opens, with each 60 s check, and when a push arrives for the open
 * conversation while the stream is down.
 */

export const FALLBACK_POLL_MS = 60_000;
/** Joins triggers that come together, and gives a new stream time to subscribe on the server. */
const CATCH_UP_DELAY_MS = 300;
/** After a drop: spreads the phones that a deploy disconnected all at once. */
const RECONNECT_SPREAD_MS = 2_000;

type Listener = (event: StreamEvent) => void;
type Realtime = {
  connected: boolean;
  subscribe: (listener: Listener) => () => void;
  /** Calls `listener` after a possible gap in the stream; the first time right away. */
  subscribeCatchUp: (listener: () => void) => () => void;
  /** Asks every screen to catch up again after a while: one of them couldn't. */
  retryCatchUp: () => void;
  /** Goes up at every possible gap: the same number twice means no event was missed in between. */
  gapCount: () => number;
};

const RealtimeContext = createContext<Realtime>({
  connected: false,
  subscribe: () => () => {},
  subscribeCatchUp: () => () => {},
  retryCatchUp: () => {},
  gapCount: () => 0,
});

export function RealtimeProvider({ children, fetch = expoFetch as unknown as StreamFetch }: { children: ReactNode; fetch?: StreamFetch }) {
  const { status, user } = useSession();
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState !== "background");
  const listeners = useRef(new Set<Listener>());
  const viewerId = user?.id ?? null;
  const [subscribe] = useState(() => (listener: Listener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  });

  const catchUps = useRef(new Set<() => void>());
  const gaps = useRef(0);
  /** Schedules a catch-up; null while signed out or in the background. */
  const requestCatchUp = useRef<((delay?: number) => void) | null>(null);
  const [catchingUp] = useState(() => ({
    subscribeCatchUp: (listener: () => void) => {
      catchUps.current.add(listener);
      if (requestCatchUp.current) listener();
      return () => {
        catchUps.current.delete(listener);
      };
    },
    retryCatchUp: () => requestCatchUp.current?.(FALLBACK_POLL_MS),
    gapCount: () => gaps.current,
  }));

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setForeground(state !== "background"));
    return () => subscription.remove();
  }, []);

  // A build that is too old keeps no connection and checks nothing (#432).
  const works = useAppUpdate().status !== "update-required";
  const connects = status === "signed-in" && foreground && works;

  useEffect(() => {
    if (!connects) return;
    let poll: ReturnType<typeof setInterval> | undefined;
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
        for (const listener of catchUps.current) listener();
      }, delay);
    };
    requestCatchUp.current = catchUp;

    /** Events may have been missed. Conversations that aren't open load again when they are. */
    const gap = () => {
      gaps.current++;
      queryClient.removeQueries({ queryKey: messageKeys.conversations, type: "inactive" });
    };
    const check = () =>
      api.me
        .unread()
        .then((counts) => setUnreadCounts(queryClient, counts))
        .catch(() => {});
    const startPolling = () => {
      if (poll) return;
      poll = setInterval(() => {
        void check();
        catchUp();
      }, FALLBACK_POLL_MS);
    };
    const stopPolling = () => {
      clearInterval(poll);
      poll = undefined;
    };

    // Coming to the foreground: catch up once, then go live.
    gap();
    void check();
    catchUp();
    startPolling();
    const stream = startLiveStream({
      fetch,
      url: api.stream.url,
      headers: api.stream.headers,
      onUpdateRequired: buildRefused,
      token: api.stream.accessToken,
      onStatus: (live) => {
        gap();
        setConnected(live);
        setStreamLive(live);
        if (live) {
          messageSender.wake();
          stopPolling();
          catchUp(CATCH_UP_DELAY_MS + (dropped ? Math.random() * RECONNECT_SPREAD_MS : 0));
        } else {
          dropped = true;
          startPolling();
        }
      },
      onEvent: (event) => {
        applyStreamEvent(queryClient, event, { viewerId, openConversationId: openConversation() });
        for (const listener of listeners.current) listener(event);
      },
    });
    const stopPushes = onPushReceived((data) => {
      if (!streamLive() && isAboutOpenConversation(data)) catchUp();
    });
    return () => {
      stream.stop();
      stopPushes();
      stopPolling();
      clearTimeout(catchUpTimer);
      requestCatchUp.current = null;
      setConnected(false);
      setStreamLive(false);
    };
  }, [connects, viewerId, queryClient, fetch]);

  return <RealtimeContext.Provider value={{ connected, subscribe, ...catchingUp }}>{children}</RealtimeContext.Provider>;
}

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
 * A failed load leaves the screen as it is and is tried again after a minute,
 * or at the next gap. Like the web's (#377).
 */
export function useCatchUp(load: () => Promise<void>) {
  const { subscribeCatchUp, retryCatchUp } = useContext(RealtimeContext);
  const latest = useRef(load);
  useEffect(() => {
    latest.current = load;
  });
  useEffect(() => {
    let mounted = true;
    let running = false;
    let again = false;
    const run = async () => {
      again = true;
      if (running) return;
      running = true;
      try {
        while (again && mounted) {
          again = false;
          await latest.current();
        }
      } catch {
        if (mounted) retryCatchUp();
      } finally {
        running = false;
      }
    };
    const unsubscribe = subscribeCatchUp(() => void run());
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [subscribeCatchUp, retryCatchUp]);
}
