"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

type Option<T extends string> = {
  value: T
  label: string
  icon?: React.ComponentType<{ className?: string }>
}

/**
 * Pill-style segmented tabs (e.g. Hot / New / Top). Scrolls horizontally on
 * small screens instead of wrapping.
 */
function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
  "aria-label": ariaLabel,
}: {
  options: Option<T>[]
  value: T
  onChange: (value: T) => void
  className?: string
  "aria-label": string
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn("scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5", className)}
    >
      {options.map(({ value: v, label, icon: Icon }) => {
        const active = v === value
        return (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(v)}
            className={cn(
              "flex h-9 shrink-0 items-center gap-1.5 rounded-chip px-4 text-sm font-semibold transition-all duration-200",
              active
                ? "bg-fg text-fg-inverse shadow-press"
                : "bg-surface text-fg-muted ring-1 ring-line hover:text-fg hover:ring-line-strong"
            )}
          >
            {Icon && <Icon className="size-4" />}
            {label}
          </button>
        )
      })}
    </div>
  )
}

export { SegmentedControl }
