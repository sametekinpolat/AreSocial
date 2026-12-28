"use client";

import { useLayoutEffect, useRef } from "react";

const supportsFieldSizing = () => typeof CSS !== "undefined" && CSS.supports("field-sizing", "content");

/**
 * Grows a textarea with its text. Browsers with CSS `field-sizing: content`
 * do this themselves (pair it with the `field-sizing-content` class); for the
 * rest the height follows `scrollHeight` whenever `value` changes. Returns
 * the ref to put on the textarea.
 */
export function useAutoHeight(value: string) {
  const el = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const node = el.current;
    if (!node || supportsFieldSizing()) return;
    node.style.height = "auto";
    node.style.height = `${node.scrollHeight}px`;
  }, [value]);

  return el;
}
