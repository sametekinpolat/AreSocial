"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Reordering a short list by dragging a handle, with mouse, touch or pen
 * (Pointer Events, so it works on phones where HTML5 drag-and-drop doesn't),
 * and with the arrow keys while the handle has focus.
 *
 * The list reorders live while dragging: whenever the pointer is over
 * another item, `onMove(id, to)` is called and the caller moves that item
 * to index `to` in its latest state (by id, so a fast drag can't act on a
 * stale index). Only the handle captures the pointer (`touch-action: none` on it),
 * so swiping elsewhere still scrolls the page.
 *
 *   const sortable = useSortable(ids, move);
 *   <li ref={sortable.itemRef(id)}>
 *     <button {...sortable.handleProps(id, `Photo ${i + 1}`)} />
 */
export function useSortable(ids: string[], onMove: (id: string, to: number) => void) {
  const items = useRef(new Map<string, HTMLElement>());
  const idsRef = useRef(ids);
  useEffect(() => {
    idsRef.current = ids;
  }, [ids]);
  const [dragging, setDragging] = useState<string | null>(null);
  /** Polite live-region text after a move, for screen readers. */
  const [announcement, setAnnouncement] = useState("");

  const itemRef = useCallback(
    (id: string) => (el: HTMLElement | null) => {
      if (el) items.current.set(id, el);
      else items.current.delete(id);
    },
    []
  );

  const moveTo = useCallback(
    (id: string, to: number, label: string) => {
      const from = idsRef.current.indexOf(id);
      const target = Math.max(0, Math.min(idsRef.current.length - 1, to));
      if (from < 0 || from === target) return;
      onMove(id, target);
      setAnnouncement(`${label} moved to position ${target + 1} of ${idsRef.current.length}.`);
    },
    [onMove]
  );

  /** Index of the item under the point, or -1. */
  const indexAt = useCallback((x: number, y: number) => {
    return idsRef.current.findIndex((id) => {
      const r = items.current.get(id)?.getBoundingClientRect();
      return r ? x >= r.left && x <= r.right && y >= r.top && y <= r.bottom : false;
    });
  }, []);

  const handleProps = useCallback(
    (id: string, label: string) => ({
      "aria-label": `Reorder ${label}`,
      "aria-roledescription": "sortable",
      title: "Drag to reorder (or use the arrow keys)",
      "data-dragging": dragging === id || undefined,
      style: { touchAction: "none" } as const,
      onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(id);
      },
      onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
        if (dragging !== id) return;
        const over = indexAt(e.clientX, e.clientY);
        if (over >= 0) moveTo(id, over, label);
      },
      onPointerUp: () => setDragging(null),
      onPointerCancel: () => setDragging(null),
      onLostPointerCapture: () => setDragging(null),
      onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
        const index = idsRef.current.indexOf(id);
        const delta = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
        const to = e.key === "Home" ? 0 : e.key === "End" ? idsRef.current.length - 1 : delta ? index + delta : null;
        if (to === null) return;
        e.preventDefault();
        moveTo(id, to, label);
        // Keep focus on the moved item's handle after React re-renders it.
        const handle = e.currentTarget;
        requestAnimationFrame(() => handle.focus());
      },
    }),
    [dragging, indexAt, moveTo]
  );

  return { itemRef, handleProps, dragging, announcement };
}

/** Returns a copy of `list` with the item whose id is `id` moved to index `to`. */
export function moveById<T extends { id: string }>(list: readonly T[], id: string, to: number): T[] {
  const from = list.findIndex((item) => item.id === id);
  if (from < 0) return list.slice();
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(next.length, to)), 0, item);
  return next;
}
