import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { focusManager } from "@tanstack/react-query";

/** After this long away, post lists start again from the top (#376). */
export const LONG_BREAK_MS = 30 * 60_000;

const longBreakListeners = new Set<() => void>();

/**
 * Tells TanStack Query when the app is in front (#376), so what is out of date
 * reloads on return; `createQueryClient` says what does. Used once, in the root
 * layout. Only "background" counts as away: an iPhone also reports "inactive"
 * for the Control Centre and system dialogs.
 */
export function useAppFocus() {
  useEffect(() => {
    let leftAt = AppState.currentState === "background" ? Date.now() : null;
    focusManager.setFocused(leftAt === null);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        leftAt ??= Date.now();
      } else if (leftAt !== null) {
        const away = Date.now() - leftAt;
        leftAt = null;
        if (away >= LONG_BREAK_MS) for (const listener of longBreakListeners) listener();
      }
      focusManager.setFocused(leftAt === null);
    });
    return () => subscription.remove();
  }, []);
}

/** Calls `handler` when the app comes back after a long break. */
export function useLongBreak(handler: () => void) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    const listener = () => latest.current();
    longBreakListeners.add(listener);
    return () => {
      longBreakListeners.delete(listener);
    };
  }, []);
}
