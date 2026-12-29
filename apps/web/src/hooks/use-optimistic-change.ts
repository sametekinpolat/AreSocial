"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { callAction } from "@/lib/call-action";
import { endGuess, newest, recordChange, startGuess, takeNewer, useChange, useGuess, type Changes } from "@/lib/viewer-changes";
import { toast } from "@/components/ui/toast";
import { useSend } from "@/hooks/use-send";

/**
 * A vote, a save or an RSVP that shows at once (#108, #201, #482) and stays after Back (#379).
 *
 * - While a request runs, the guess shows; then what the server stored. The
 *   guess is kept for the tab, so it also shows on a page opened meanwhile (#674).
 * - On failure the guess goes, with a toast, and nothing is kept.
 * - Only the latest click ends the guess: an older answer never shows through.
 */
export function useOptimisticChange<K extends keyof Changes>(kind: K, id: string, server: Changes[K], asOf: number) {
  const viewerId = useSession().data?.user?.id ?? null;
  const change = useChange(viewerId, kind, id);
  const guess = useGuess(viewerId, kind, id);
  const [, sendChange] = useSend();

  // Newer data, e.g. after a vote on another device: older copies of the item follow it.
  const newer = change && asOf > change.at;
  useEffect(() => {
    if (newer) takeNewer(viewerId, kind, id, server, asOf);
  });

  function set(value: Changes[K], send: () => Promise<Answer<Changes[K]>>, onStored?: () => void) {
    const click = startGuess(viewerId, kind, id, value);
    sendChange(async () => {
      let isLatest = false;
      let result;
      try {
        result = await callAction(send);
        if (!("error" in result)) recordChange(viewerId, kind, id, result.value, result.at);
      } finally {
        // Also when the answer is a redirect, or the button would stay disabled.
        isLatest = endGuess(viewerId, kind, id, click);
      }
      if (!isLatest) return; // a newer click owns the state now
      if ("error" in result) toast.error(result.error);
      else onStored?.();
    });
  }

  return { value: guess?.shown ? guess.shown.value : newest(server, asOf, change), set, isPending: guess !== undefined };
}

/** What the server stored, and when. */
export type Answer<T> = { error: string } | { value: T; at: number };
