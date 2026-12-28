import { useState } from "react";
import type { useModAction } from "@/hooks/use-mod-action";
import { inOrder, swapped } from "@/lib/move-order";

type Run = ReturnType<typeof useModAction>["run"];

/**
 * Moving the items of a list that comes from the page's props (#381). The new
 * order shows at once and gives way to the server's list when that arrives, or
 * when the move fails.
 */
export function useMoveOrder<T extends { id: string }>(items: T[], run: Run) {
  const [order, setOrder] = useState<string[] | null>(null);
  const shown = order ? inOrder(items, order) : items;

  function move(index: number, direction: -1 | 1, save: (ids: string[]) => ReturnType<Parameters<Run>[0]>) {
    const ids = swapped(shown.map((item) => item.id), index, index + direction);
    if (!ids) return;
    const clear = () => setOrder(null);
    setOrder(ids);
    run(() => save(ids), null, clear, clear);
  }

  return { shown, move };
}
