import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import { fetch as expoFetch } from "expo/fetch";
import { useQueryClient } from "@tanstack/react-query";
import type { StreamEvent } from "@aresocial/shared/api";
import { applyStreamEvent, setUnreadCounts } from "@/hooks/use-messages";
import { api } from "@/lib/api";
import { startLiveStream, type StreamFetch } from "@/lib/live-stream";
import { openConversation } from "@/lib/open-conversation";
import { useSession } from "@/providers/session";

/**
 * The app's live connection (#341), like the web's (#340): one stream while
 * the app is in the foreground and you're signed in. It closes in the
 * background, where pushes take over, and opens again when you come back,
 * after one check of the counts. While it can't connect, the counts come
 * from `/me/unread` every 60 s. Events go into the query cache; screens
 * can also listen with `useStreamEvents`.
 */

export const FALLBACK_POLL_MS = 60_000;

type Listener = (event: StreamEvent) => void;
type Realtime = { connected: boolean; subscribe: (listener: Listener) => () => void };

const RealtimeContext = createContext<Realtime>({ connected: false, subscribe: () => () => {} });

export function RealtimeProvider({ children, fetch = expoFetch as unknown as StreamFetch }: { children: ReactNode; fetch?: StreamFetch }) {
  const { status, user } = useSession();
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const [active, setActive] = useState(AppState.currentState === "active");
  const listeners = useRef(new Set<Listener>());
  const viewerId = user?.id ?? null;
  const [subscribe] = useState(() => (listener: Listener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  });

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setActive(state === "active"));
    return () => subscription.remove();
  }, []);

  const signedIn = status === "signed-in";

  useEffect(() => {
    if (!signedIn || !active) return;
    let poll: ReturnType<typeof setInterval> | undefined;
    const check = () =>
      api.me
        .unread()
        .then((counts) => setUnreadCounts(queryClient, counts))
        .catch(() => {});
    const startPolling = () => {
      if (!poll) poll = setInterval(check, FALLBACK_POLL_MS);
    };
    const stopPolling = () => {
      clearInterval(poll);
      poll = undefined;
    };

    // Coming to the foreground: catch up once, then go live.
    void check();
    startPolling();
    const stream = startLiveStream({
      fetch,
      url: api.stream.url,
      token: api.stream.accessToken,
      onStatus: (live) => {
        setConnected(live);
        if (live) stopPolling();
        else startPolling();
      },
      onEvent: (event) => {
        applyStreamEvent(queryClient, event, { viewerId, openConversationId: openConversation() });
        for (const listener of listeners.current) listener(event);
      },
    });
    return () => {
      stream.stop();
      stopPolling();
      setConnected(false);
    };
  }, [signedIn, active, viewerId, queryClient, fetch]);

  return <RealtimeContext.Provider value={{ connected, subscribe }}>{children}</RealtimeContext.Provider>;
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
