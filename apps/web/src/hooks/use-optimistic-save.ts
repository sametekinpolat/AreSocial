"use client";

import { useOptimisticChange } from "@/hooks/use-optimistic-change";

/** What a save action answers: the state as stored, and when (ms, #379). */
export type SaveResult = { error: string } | { saved: boolean; at: number };

/**
 * Optimistic Save / Saved state for anything bookmarkable (#108). `send`
 * sets the saved state (never toggles) and resolves to `{ error }` on
 * failure; the state then rolls back with a toast. `onChange` runs once the
 * server agreed, e.g. so the Saved list can drop an unsaved item.
 */
export function useOptimisticSave({
  id,
  asOf,
  isSaved,
  send,
  onChange,
}: {
  id: string;
  /** When the server read `isSaved`. */
  asOf: number;
  isSaved: boolean;
  send: (saved: boolean) => Promise<SaveResult>;
  onChange?: (saved: boolean) => void;
}) {
  const { value: saved, set, isPending } = useOptimisticChange("saved", id, isSaved, asOf);

  function toggle() {
    const next = !saved;
    set(
      next,
      async () => {
        const result = await send(next);
        return "error" in result ? result : { value: result.saved, at: result.at };
      },
      () => onChange?.(next)
    );
  }

  return { saved, toggle, isPending };
}
