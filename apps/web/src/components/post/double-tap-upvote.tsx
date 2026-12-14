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
      setBurst((b) => ({ x: tap.x, y: tap.y, key: (b?.key ?? 0) + 1 }));
      onUpvote();
      return;
    }
    last.current = tap;
    if (onSingleTap) pending.current = window.setTimeout(onSingleTap, DOUBLE_TAP_MS);
  }

  const burstEl = burst && <UpvoteBurst key={burst.key} x={burst.x} y={burst.y} />;
  return { onTap, burst: burstEl };
}

/**
 * Text you can double-tap with a finger to upvote (comments, a text post on
 * its page). Mouse double-clicks are left alone, so they still select words,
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
