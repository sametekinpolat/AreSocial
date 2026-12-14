"use client";

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { ArrowBigUp } from "lucide-react";
import { cn } from "@/lib/utils";

/** How long a single tap waits for a second one (#109), like the app's. */
export const DOUBLE_TAP_MS = 200;
/** Two taps further apart than this aren't a double-tap. */
const SLOP_PX = 24;
const BURST_MS = 650;

type Burst = { x: number; y: number; key: number };
type Tap = { at: number; x: number; y: number };

/**
 * Double-tap to upvote (#109). `onUpvote` should only ever add an upvote.
 * Returns what a tap target needs: `onTap` for each tap, and the burst to
 * render inside the (positioned) target.
 *
 * With `onSingleTap`, a single tap waits `DOUBLE_TAP_MS` for a second one,
 * then runs it. A keyboard "click" (Enter or Space, `detail === 0`) runs it
 * at once.
 */
export function useDoubleTapUpvote({ onUpvote, onSingleTap }: { onUpvote: () => void; onSingleTap?: () => void }) {
  const last = useRef<Tap | null>(null);
  const pending = useRef<number | undefined>(undefined);
  const [burst, setBurst] = useState<Burst | null>(null);

  useEffect(() => () => window.clearTimeout(pending.current), []);
  useEffect(() => {
    if (!burst) return;
    const timer = window.setTimeout(() => setBurst(null), BURST_MS);
    return () => window.clearTimeout(timer);
  }, [burst]);

  function onTap(e: MouseEvent<HTMLElement> | PointerEvent<HTMLElement>) {
    if (e.detail === 0 && e.type === "click") {
      onSingleTap?.();
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const tap = { at: e.timeStamp, x: e.clientX - rect.left, y: e.clientY - rect.top };
    const prev = last.current;
    const isDouble = !!prev && tap.at - prev.at <= DOUBLE_TAP_MS && Math.hypot(tap.x - prev.x, tap.y - prev.y) <= SLOP_PX;

    if (isDouble) {
      last.current = null;
      window.clearTimeout(pending.current);
      fire(tap.x, tap.y);
      return;
    }
    last.current = tap;
    if (onSingleTap) pending.current = window.setTimeout(onSingleTap, DOUBLE_TAP_MS);
  }

  function fire(x: number, y: number) {
    setBurst((b) => ({ x, y, key: (b?.key ?? 0) + 1 }));
    onUpvote();
  }

  /** Upvotes now, with the burst where the event happened. */
  function upvoteAt(e: MouseEvent<HTMLElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    fire(e.clientX - rect.left, e.clientY - rect.top);
  }

  const burstEl = burst && <UpvoteBurst key={burst.key} x={burst.x} y={burst.y} />;
  return { onTap, upvoteAt, burst: burstEl };
}

/** Parts of a card that do something on their own, so tapping them never counts. */
const INTERACTIVE =
  "a, button, input, textarea, select, label, video, audio, iframe, [role='button'], [role='link'], [role='menuitem'], [contenteditable='true']";

/** Whether the point is over a line of text (not just inside a block that has some). */
function isOverText(x: number, y: number): boolean {
  const doc = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node } | null };
  const node = doc.caretPositionFromPoint?.(x, y)?.offsetNode ?? document.caretRangeFromPoint?.(x, y)?.startContainer;
  if (!node || node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) return false;
  const range = document.createRange();
  range.selectNodeContents(node);
  return Array.from(range.getClientRects()).some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
}

/**
 * Double-tap to upvote on a whole card's empty space (#109). Spread the
 * returned handlers on the card's (positioned) element and render `burst`
 * inside it. Links, buttons and other controls don't count; neither do
 * mouse double-clicks on text, which still select words. With touch, text
 * counts too. Nothing in a dialog opened from the card counts either.
 */
export function useCardDoubleTap({ onUpvote, disabled = false }: { onUpvote: () => void; disabled?: boolean }) {
  const { onTap, upvoteAt, burst } = useDoubleTapUpvote({ onUpvote });
  const lastTouch = useRef(Number.NEGATIVE_INFINITY);

  const counts = (e: MouseEvent<HTMLElement> | PointerEvent<HTMLElement>) => {
    const target = e.target as Element;
    return !disabled && e.currentTarget.contains(target) && !target.closest(INTERACTIVE);
  };

  return {
    burst,
    handlers: {
      onPointerUp: (e: PointerEvent<HTMLElement>) => {
        if (e.pointerType !== "touch") return;
        lastTouch.current = e.timeStamp;
        if (counts(e)) onTap(e);
      },
      // On empty space, stop the second press from selecting a nearby word.
      onMouseDown: (e: MouseEvent<HTMLElement>) => {
        if (e.detail >= 2 && counts(e) && !isOverText(e.clientX, e.clientY)) e.preventDefault();
      },
      onDoubleClick: (e: MouseEvent<HTMLElement>) => {
        // A finger's double-tap was handled on pointer up; some browsers send a dblclick too.
        if (e.timeStamp - lastTouch.current < 1000 || !counts(e)) return;
        // On text, a double-click selects a word, as always.
        if (isOverText(e.clientX, e.clientY)) return;
        upvoteAt(e);
      },
    },
  };
}

/**
 * Text you can double-tap with a finger to upvote (comments). Mouse double-clicks are left alone, so they still select words,
 * and taps on links inside still open them.
 */
export function DoubleTapText({ onUpvote, className, children }: { onUpvote: () => void; className?: string; children: ReactNode }) {
  const { onTap, burst } = useDoubleTapUpvote({ onUpvote });
  return (
    <div
      data-slot="double-tap-upvote"
      // No double-tap zoom, so the second tap reaches us at once.
      className={cn("relative touch-manipulation", className)}
      onPointerUp={(e) => {
        if (e.pointerType !== "touch") return;
        if ((e.target as Element).closest("a, button, [role='button'], input, textarea")) return;
        onTap(e);
      }}
    >
      {children}
      {burst}
    </div>
  );
}

/** The up arrow that pops, rises and fades where the user double-tapped. None with reduced motion. */
function UpvoteBurst({ x, y }: { x: number; y: number }) {
  return (
    <span
      aria-hidden
      data-testid="upvote-burst"
      className="pointer-events-none absolute z-[3] hidden -translate-x-1/2 -translate-y-1/2 text-up motion-safe:block"
      style={{ left: x, top: y }}
    >
      <ArrowBigUp className="size-[72px] animate-upvote-burst drop-shadow-lg" fill="currentColor" strokeWidth={1.5} />
    </span>
  );
}
