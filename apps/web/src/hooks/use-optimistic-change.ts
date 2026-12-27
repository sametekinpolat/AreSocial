"use client";

import { useEffect, useState, useTransition, useRef } from "react";
import { useSession } from "next-auth/react";
import { callAction } from "@/lib/call-action";
import { newest, recordChange, takeNewer, useChange, type Changes } from "@/lib/viewer-changes";
import { toast } from "@/components/ui/toast";

/**
 * A vote or a save that shows at once (#108, #201) and stays after Back (#379).
 *
 * - While a request runs, the guess shows; then what the server stored.
 * - On failure the guess goes, with a toast, and nothing is kept.
 * - Only the latest click ends the guess: an older answer never shows through.
 */
export function useOptimisticChange<K extends keyof Changes>(kind: K, id: string, server: Changes[K], asOf: number) {
  const viewerId = useSession().data?.user?.id ?? null;
  const change = useChange(viewerId, kind, id);
  const [guess, setGuess] = useState<{ value: Changes[K] } | null>(null);
  const [isPending, startTransition] = useTransition();
  const latest = useRef(0);

  // Newer data, e.g. after a vote on another device: older copies of the item follow it.
  const newer = change && asOf > change.at;
  useEffect(() => {
    if (newer) takeNewer(viewerId, kind, id, server, asOf);
  });

  function set(value: Changes[K], send: () => Promise<Answer<Changes[K]>>, onStored?: () => void) {
    const click = ++latest.current;
    setGuess({ value });
    startTransition(async () => {
      const result = await callAction(send);
      const failed = "error" in result;
      if (!failed) recordChange(viewerId, kind, id, result.value, result.at);
      if (click !== latest.current) return; // a newer click owns the state now
      setGuess(null);
      if (failed) toast.error(result.error);
      else onStored?.();
    });
  }

  return { value: guess ? guess.value : newest(server, asOf, change), set, isPending };
}

/** What the server stored, and when. */
export type Answer<T> = { error: string } | { value: T; at: number };
