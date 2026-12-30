"use client";

import { useSyncExternalStore } from "react";
import { pendingEmail } from "@/lib/pending-email";

const neverChanges = () => () => {};

/**
 * The address an earlier page left in this tab (#487), or null without one.
 * `undefined` on the server and while hydrating, when it isn't known yet.
 */
export function usePendingEmail(purpose: Parameters<typeof pendingEmail>[0]): string | null | undefined {
  return useSyncExternalStore(
    neverChanges,
    () => pendingEmail(purpose),
    () => undefined
  );
}
