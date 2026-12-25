import { useCallback, useEffect, useRef } from "react";
import { useFocusEffect } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useCatchUp, useStreamEvents } from "@/providers/realtime";
import { useSession } from "@/providers/session";
import { reloadNotifications } from "./use-notifications";

/** Joins events that come together, and spreads the phones that one event reaches at the same moment. */
const RELOAD_DELAY_MS = 300;
const RELOAD_SPREAD_MS = 1_700;

/**
 * Keeps the open Alerts list current (#376): it reloads when the tab opens,
 * after every `unread` event, and after a possible gap in the live stream,
 * such as a return to the app. Not only when the count changes: a report
 * alert's number can go up while the count stays the same. Behind another
 * screen it waits until the tab is opened again.
 */
export function useLiveNotifications() {
  const signedIn = useSession().status === "signed-in";
  const queryClient = useQueryClient();
  const showing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useStreamEvents((event) => {
    if (event.type !== "unread" || !showing.current || timer.current) return;
    timer.current = setTimeout(
      () => {
        timer.current = undefined;
        void reloadNotifications(queryClient);
      },
      RELOAD_DELAY_MS + Math.random() * RELOAD_SPREAD_MS
    );
  });

  // A failed load is tried again after a minute.
  useCatchUp(async () => {
    if (showing.current) await reloadNotifications(queryClient, { throwOnError: true });
  });

  const stop = useCallback(() => {
    showing.current = false;
    clearTimeout(timer.current);
    timer.current = undefined;
  }, []);
  useFocusEffect(
    useCallback(() => {
      if (!signedIn) return;
      showing.current = true;
      void reloadNotifications(queryClient);
      return stop;
    }, [signedIn, queryClient, stop])
  );
  useEffect(() => stop, [stop]);
}
