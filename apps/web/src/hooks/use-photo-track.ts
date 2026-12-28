"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type WheelEvent } from "react";

/** A slide that hasn't moved for this long has stopped. */
const STOPPED_MS = 150;
/** An arrow clicked this recently still takes a click on its spot, even if it's gone. */
const ARROW_GUARD_MS = 500;
const ARROW_GUARD_PX = 24;

/**
 * A scroll-snap strip of photos with a counter, arrow buttons and arrow keys,
 * for the carousel and the full-screen viewer (#668). `index` is the photo
 * shown, or the one it is sliding to: quick clicks count on from there, not
 * from wherever the slide has got to. A swipe takes over at once.
 *
 * Put `trackRef` and `trackHandlers` on the strip, `onKeyDown` around it, and
 * `clickArrow` on the arrows.
 */
export function usePhotoTrack(count: number, startIndex = 0) {
  const [index, setIndex] = useState(startIndex);
  const track = useRef<HTMLDivElement | null>(null);
  /** The photo we are sliding to; null when the strip rests or a finger moves it. */
  const target = useRef<number | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const frame = useRef(0);
  const lastArrow = useRef({ at: Number.NEGATIVE_INFINITY, x: 0, y: 0 });

  const stopWaiting = () => {
    window.clearTimeout(timer.current);
    cancelAnimationFrame(frame.current);
  };
  useEffect(() => stopWaiting, []);

  // Start on `startIndex`, without animating.
  const trackRef = useCallback(
    (el: HTMLDivElement | null) => {
      track.current = el;
      if (el) el.scrollLeft = startIndex * el.clientWidth;
    },
    [startIndex]
  );

  function followPosition() {
    target.current = null;
    stopWaiting();
    const el = track.current;
    if (el) setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
  }

  /** If the slide stops short of its photo, show the one it stopped on. */
  function followWhenStopped() {
    stopWaiting();
    timer.current = window.setTimeout(() => {
      // On a busy page a scroll may still be waiting to be reported; it is before the next frame.
      frame.current = requestAnimationFrame(followPosition);
    }, STOPPED_MS);
  }

  function goTo(to: number, behavior: ScrollBehavior = "smooth") {
    const el = track.current;
    if (!el) return;
    const next = Math.max(0, Math.min(count - 1, to));
    target.current = next;
    setIndex(next); // arrows and counter respond before the scroll finishes
    el.scrollTo({ left: next * el.clientWidth, behavior });
    followWhenStopped();
  }

  const step = (by: 1 | -1) => goTo((target.current ?? index) + by);

  return {
    index,
    goTo,
    trackRef,
    track,
    clickArrow: (by: 1 | -1) => (e: MouseEvent) => {
      lastArrow.current = { at: e.timeStamp, x: e.clientX, y: e.clientY };
      step(by);
    },
    onKeyDown: (e: KeyboardEvent) => {
      // The viewer's keys also reach the carousel that opened it. Alt+Left is the browser's Back.
      if (count < 2 || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault(); // the browser would scroll the strip as well, against ours
      step(e.key === "ArrowLeft" ? -1 : 1);
    },
    trackHandlers: {
      onScroll: () => {
        const el = track.current;
        if (!el) return;
        if (target.current === null || Math.abs(el.scrollLeft - target.current * el.clientWidth) <= 1) followPosition();
        else followWhenStopped();
      },
      onTouchStart: () => {
        target.current = null;
      },
      onWheel: (e: WheelEvent) => {
        if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) target.current = null;
      },
      // At either end the arrow goes away, and one more quick click would open or upvote the photo under it.
      onClickCapture: (e: MouseEvent) => {
        const last = lastArrow.current;
        const onArrow = Math.hypot(e.clientX - last.x, e.clientY - last.y) <= ARROW_GUARD_PX;
        if (e.detail === 0 || !onArrow || e.timeStamp - last.at > ARROW_GUARD_MS) return;
        last.at = e.timeStamp;
        e.preventDefault();
        e.stopPropagation();
      },
    },
  };
}
