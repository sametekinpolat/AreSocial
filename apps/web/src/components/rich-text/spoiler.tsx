"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Inline spoiler. Hidden text is blurred behind a soft bar; hovering shows it
 * can be opened, and a click (or Enter/Space) reveals it. Clicks don't bubble,
 * so a spoiler inside a card link reveals instead of navigating.
 */
export function Spoiler({ children, className }: { children: React.ReactNode; className?: string }) {
  const [revealed, setRevealed] = useState(false);

  if (revealed) {
    return (
      <span data-slot="spoiler" data-revealed="true" className={cn("rounded-[0.3em] bg-surface-2 box-decoration-clone", className)}>
        {children}
      </span>
    );
  }

  const reveal = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setRevealed(true);
  };

  return (
    <span
      data-slot="spoiler"
      role="button"
      tabIndex={0}
      aria-label="Spoiler, select to reveal"
      title="Click to reveal spoiler"
      onClick={reveal}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") reveal(e);
      }}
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
