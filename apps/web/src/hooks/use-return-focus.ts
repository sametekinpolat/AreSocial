"use client";

import { useEffect, useRef } from "react";
import { isFocusAt } from "@/lib/focus";

/**
 * For a form that folds up into a button (#424). Call the returned function
 * right before it closes: the focus then goes to the button, unless the
 * writer has moved on. The page doesn't scroll for it.
 */
export function useReturnFocus(
  isOpen: boolean,
  { form, button }: { form: React.RefObject<HTMLElement | null>; button: React.RefObject<HTMLElement | null> }
) {
  // The button is only there again once the form is closed.
  const returning = useRef(false);
  useEffect(() => {
    if (isOpen || !returning.current) return;
    returning.current = false;
    button.current?.focus({ preventScroll: true });
  }, [isOpen, button]);
  return () => {
    returning.current = isFocusAt(form.current);
  };
}
