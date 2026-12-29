"use client";

import { useRef, useState, type TouchEvent } from "react";
import { SWIPE_CLOSE_PX } from "@/components/ui/sheet";

/** How far a finger moves before we know which way it is going. */
const DIRECTION_PX = 10;
/** A quick flick closes from here on, at this speed. */
const FLICK_PX = 30;
const FLICK_PX_PER_MS = 0.5;

type Touch = { x: number; y: number; lastY: number; lastAt: number; speed: number; down: boolean };

/**
 * Swipe down with a finger to close something full screen (#668). `drag` is how
 * far it has been pulled, or null when no finger is pulling it. A short swipe
 * lets go again, and sideways swipes, two fingers and a zoomed-in page are left
 * to the browser. Give the element `touch-action: pan-x pinch-zoom`.
 */
export function useSwipeDown(onClose: () => void) {
  const touch = useRef<Touch | null>(null);
  const [drag, setDrag] = useState<number | null>(null);

  const stop = () => {
    touch.current = null;
    setDrag(null);
  };

  return {
    drag,
    handlers: {
      onTouchStart: (e: TouchEvent) => {
        stop();
        if (e.touches.length > 1 || (window.visualViewport?.scale ?? 1) > 1.01) return;
        const { clientX: x, clientY: y } = e.touches[0];
        touch.current = { x, y, lastY: y, lastAt: e.timeStamp, speed: 0, down: false };
      },
      onTouchMove: (e: TouchEvent) => {
        const t = touch.current;
        if (!t) return;
        const { clientX, clientY } = e.touches[0];
        const dx = Math.abs(clientX - t.x);
        const dy = clientY - t.y;
        if (!t.down) {
          if (Math.max(dx, Math.abs(dy)) < DIRECTION_PX) return;
          if (dy <= dx) return stop();
          t.down = true;
        }
        t.speed = (clientY - t.lastY) / Math.max(1, e.timeStamp - t.lastAt);
        t.lastY = clientY;
        t.lastAt = e.timeStamp;
        setDrag(Math.max(0, dy));
      },
      onTouchEnd: (e: TouchEvent) => {
        const t = touch.current;
        stop();
        if (!t?.down) return;
        const distance = t.lastY - t.y;
        // A finger that rested before lifting is no longer flicking.
        const flicked = distance > FLICK_PX && t.speed > FLICK_PX_PER_MS && e.timeStamp - t.lastAt < 100;
        if (flicked || distance > SWIPE_CLOSE_PX) onClose();
      },
      onTouchCancel: stop,
    },
  };
}
