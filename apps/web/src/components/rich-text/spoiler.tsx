"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Inline spoiler. Hidden text is blurred behind a soft bar; hovering shows it
 * can be opened, and a click (or Enter/Space) reveals it. Clicking a shown
 * spoiler hides it again (#174), unless that click ends a text selection.
 * Clicks don't bubble, so a spoiler inside a card link toggles instead of
 * navigating. Both states render the same outer span, so focus stays put.
 *
 * Inside a link (`inLink`), a shown spoiler stays shown and its clicks go to
 * the link, or a link that's all spoiler could never open.
 */
export function Spoiler({ children, className, inLink = false }: { children: React.ReactNode; className?: string; inLink?: boolean }) {
  const [revealed, setRevealed] = useState(false);
  const pressedAt = useRef<{ x: number; y: number } | null>(null);

  if (revealed && inLink) {
    return (
      <span data-slot="spoiler" data-revealed="true" className={cn("rounded-[0.3em] bg-surface-2 box-decoration-clone", className)}>
        {children}
      </span>
    );
  }

  const toggle = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // A click that ends a drag-selection of the shown text keeps it shown.
    // (The selection itself can't tell: a plain click inside an old selection
    // still sees it until after the click.)
    const from = pressedAt.current;
    const dragged = e.nativeEvent instanceof MouseEvent && from && Math.hypot(e.nativeEvent.clientX - from.x, e.nativeEvent.clientY - from.y) > 4;
    if (revealed && dragged && !window.getSelection()?.isCollapsed) return;
    setRevealed(!revealed);
  };

  const shared = {
    "data-slot": "spoiler",
    role: "button",
    tabIndex: 0,
    "aria-expanded": revealed,
    onMouseDown: (e: React.MouseEvent) => {
      pressedAt.current = { x: e.clientX, y: e.clientY };
    },
    onClick: toggle,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") toggle(e);
    },
  } as const;

  if (revealed) {
    return (
      <span
        {...shared}
        data-revealed="true"
        title="Click to hide spoiler"
        className={cn(
          "cursor-pointer rounded-[0.3em] bg-surface-2 box-decoration-clone focus-visible:outline-2 focus-visible:outline-ring",
          className
        )}
      >
        {children}
      </span>
    );
  }

  return (
    <span
      {...shared}
      aria-label="Spoiler, select to reveal"
      title="Click to reveal spoiler"
      className={cn(
        "cursor-pointer select-none rounded-[0.3em] bg-surface-3 text-transparent box-decoration-clone [text-shadow:0_0_0.45em_var(--fg-muted)]",
        "transition-[background-color,text-shadow] duration-200 hover:bg-tint-soft hover:[text-shadow:0_0_0.3em_var(--tint-text)]",
        "focus-visible:outline-2 focus-visible:outline-ring",
        className
      )}
    >
      <span aria-hidden>{children}</span>
    </span>
  );
}
