"use client";

import { useEffect, useState } from "react";

/** How often an open, visible tab asks for the unread count. */
export const UNREAD_POLL_MS = 30_000;

/**
 * The unread notification count, kept current without a reload (#62).
 * Starts from the server-rendered count and takes it again whenever the
 * layout re-renders (marking read revalidates it). In between it polls
 * every UNREAD_POLL_MS while the tab is visible, and right away when the
 * tab comes back into view. Signed out (`enabled` false) it does nothing.
 */
export function useUnreadNotifications(initial: number, enabled: boolean): number {
  const [state, setState] = useState({ initial, count: initial });
  let count = state.count;
  if (state.initial !== initial) {
    count = initial;
    setState({ initial, count: initial });
  }

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const refresh = async () => {
      clearTimeout(timer);
      if (stopped || document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/notifications/unread", { cache: "no-store" });
        // Signed out in another tab: stop asking.
        if (res.status === 401) return void (stopped = true);
        if (res.ok) {
          const { unread } = (await res.json()) as { unread: number };
          if (!stopped && Number.isInteger(unread)) setState((prev) => ({ ...prev, count: unread }));
        }
      } catch {
        // Offline or a deploy in progress: try again on the next tick.
      }
      if (!stopped) timer = setTimeout(refresh, UNREAD_POLL_MS);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };

    timer = setTimeout(refresh, UNREAD_POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled]);

  return count;
}
