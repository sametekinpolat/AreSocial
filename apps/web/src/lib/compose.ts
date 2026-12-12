"use client";

import { useEffect, useRef } from "react";

/**
 * "Create post" requests from the global + buttons.
 *
 * A page that has its own composer (home feed, a community page) registers a
 * listener with `useComposeRequest`. The + button then asks that page to open
 * its composer, so on a community page you post straight into it. Pages
 * without a composer get no listener, and the + button falls back to the
 * home composer (`/#compose`).
 */
const EVENT = "aresocial:compose";
let listenerCount = 0;

export const COMPOSE_FALLBACK_HREF = "/#compose";

export function hasComposeListener() {
  return listenerCount > 0;
}

export function requestCompose() {
  window.dispatchEvent(new Event(EVENT));
}

export function useComposeRequest(handler: () => void) {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    const listener = () => handlerRef.current();
    listenerCount += 1;
    window.addEventListener(EVENT, listener);
    return () => {
      listenerCount -= 1;
      window.removeEventListener(EVENT, listener);
    };
  }, []);
}
