import { useEffect, useRef } from "react";
import { AccessibilityInfo, Platform } from "react-native";
import { CHAR_COUNT_PAUSE_MS, charCountMessage, charCountStage } from "@aresocial/shared/char-count";

/** Reads a message aloud on iOS and Android, after any message still being read. For text no live region shows. */
export function announce(message: string) {
  if (message) AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
}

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
  announce(message);
}

/** Announces a text when it appears or changes. Pair it with a live region for Android. */
export function useAnnounceOnIOS(message: string | null | undefined) {
  useEffect(() => {
    if (message) announceOnIOS(message);
  }, [message]);
}

/**
 * Reads a character counter aloud only when it reaches another stage, after a
 * pause in typing (#424), like the web's. Its text needs no live region.
 */
export function useAnnounceCharCount(count: number, max: number) {
  const stage = charCountStage(count, max);
  // Text that was there from the start is not news.
  const announced = useRef(stage);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (stage === announced.current) return;
      announced.current = stage;
      announce(charCountMessage(count, max));
    }, CHAR_COUNT_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [count, max, stage]);
}
