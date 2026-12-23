"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";
import { updateThemeAction } from "@/actions/settings";
import { callAction } from "@/lib/call-action";
import type { ThemePreference } from "@aresocial/shared/validations/settings";

const SAVE_DELAY_MS = 600;

/**
 * Keeps the account's saved theme and this browser's theme in step:
 * once per browser session the saved theme is applied, and after that any
 * change (header toggle, account menu, settings page) is saved back.
 */
export function ThemePreferenceSync({ userId, saved }: { userId: string; saved: ThemePreference | null }) {
  const { theme, setTheme } = useTheme();
  const lastSaved = useRef<string | null>(saved);
  const ready = useRef(false);

  useEffect(() => {
    if (ready.current || !theme) return;
    ready.current = true;
    const key = `theme-synced:${userId}`;
    if (saved && !sessionStorage.getItem(key)) setTheme(saved);
    // Nothing saved yet: treat this browser's choice as the baseline, don't write it.
    else if (!saved) lastSaved.current = theme;
    sessionStorage.setItem(key, "1");
  }, [theme, saved, setTheme, userId]);

  useEffect(() => {
    if (!ready.current || !theme || theme === lastSaved.current) return;
    // Debounced so flicking through options saves once; a newer change cancels this.
    const timer = setTimeout(() => {
      lastSaved.current = theme;
      void callAction(() => updateThemeAction(theme)); // fails quietly
    }, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [theme]);

  return null;
}
