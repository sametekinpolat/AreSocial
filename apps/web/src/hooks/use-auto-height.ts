"use client";

import { useImperativeHandle, useLayoutEffect, useRef } from "react";

const supportsFieldSizing = () => typeof CSS !== "undefined" && CSS.supports("field-sizing", "content");

/**
 * Grows a textarea with its text. Browsers with CSS `field-sizing: content`
 * do this themselves (pair it with the `field-sizing-content` class); for the
 * rest the height follows `scrollHeight` whenever `value` changes. Returns
 * the ref to put on the textarea; `forwardRef` receives the same element.
 */
export function useAutoHeight(value: string, forwardRef?: React.Ref<HTMLTextAreaElement>) {
  const el = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(forwardRef, () => el.current as HTMLTextAreaElement, []);

  useLayoutEffect(() => {
    const node = el.current;
    if (!node || supportsFieldSizing()) return;
    node.style.height = "auto";
    node.style.height = `${node.scrollHeight}px`;
  }, [value]);

  return el;
}
