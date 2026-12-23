"use client";

import { useState, useTransition } from "react";
import { callAction } from "@/lib/call-action";
import { toast } from "@/components/ui/toast";

/**
 * Optimistic Save / Saved state for anything bookmarkable (#108). `send`
 * sets the saved state (never toggles) and resolves to `{ error }` on
 * failure; the state then rolls back with a toast. `onChange` runs once the
 * server agreed, e.g. so the Saved list can drop an unsaved item.
 */
export function useOptimisticSave({
  isSaved,
  send,
  onChange,
}: {
  isSaved: boolean;
  send: (saved: boolean) => Promise<{ error?: string } | undefined | void>;
  onChange?: (saved: boolean) => void;
}) {
  const [saved, setSaved] = useState(isSaved);
  const [isPending, startTransition] = useTransition();

  function toggle() {
    const next = !saved;
    setSaved(next);
    startTransition(async () => {
      const result = await callAction(() => send(next));
      if (result?.error) {
        setSaved(!next);
        toast.error(result.error);
        return;
      }
      onChange?.(next);
    });
  }

  return { saved, toggle, isPending };
}
