import { useEffect } from "react";
import { AccessibilityInfo, Platform } from "react-native";

/** The same text again within this time is read once, e.g. several cards that all failed to load. */
const REPEAT_MS = 1000;
let last = { message: "", at: 0 };

/**
 * Reads a message aloud on iOS (#447), after any message still being read.
 * React Native ignores `accessibilityLiveRegion` there; Android reads those
 * itself, so announcing on Android too would say everything twice.
 */
export function announceOnIOS(message: string) {
  if (Platform.OS !== "ios" || !message) return;
  const now = Date.now();
  if (message === last.message && now - last.at < REPEAT_MS) return;
  last = { message, at: now };
  AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
}

/** Announces a text when it appears or changes. Pair it with a live region for Android. */
export function useAnnounceOnIOS(message: string | null | undefined) {
  useEffect(() => {
    if (message) announceOnIOS(message);
  }, [message]);
}
