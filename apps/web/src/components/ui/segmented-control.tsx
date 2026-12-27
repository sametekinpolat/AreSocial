"use client"

import * as React from "react"

import { formatTotal } from "@/lib/format"
import { cn } from "@/lib/utils"
import { solidTone } from "./tones"

type Option<T extends string> = {
  value: T
  label: string
  icon?: React.ComponentType<{ className?: string }>
  /** Small number badge, e.g. pending items. */
  count?: number
  /** There are more than `count`: shown as "200+". */
  countMore?: boolean
  /** Highlight the count (e.g. something needs attention). */
  alert?: boolean
  /** Shown but can't be picked; say why next to the control. */
  disabled?: boolean
}

/**
 * Pill tabs (Hot / New / Top, filters, section tabs). Scrolls sideways on
 * small screens and keeps the active pill in view.
 */
function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  tone = "neutral",
  variant = "pill",
  className,
  "aria-label": ariaLabel,
}: {
  options: Option<T>[]
  value: T
  onChange: (value: T) => void
  /** Colour of the active pill. */
  tone?: "neutral" | "tint"
  /** `pill`: outlined pills. `ghost`: no outline until active (tab bars). */
  variant?: "pill" | "ghost"
  className?: string
  "aria-label": string
}) {
  const barRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const bar = barRef.current
    const el = bar?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!bar || !el || bar.scrollWidth <= bar.clientWidth) return
    bar.scrollTo({ left: el.offsetLeft - (bar.clientWidth - el.offsetWidth) / 2, behavior: "smooth" })
  }, [value])

  return (
    <div
      ref={barRef}
      role="tablist"
      aria-label={ariaLabel}
      className={cn("scrollbar-none relative -mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5", className)}
    >
      {options.map(({ value: v, label, icon: Icon, count, countMore, alert, disabled }) => {
        const active = v === value
        return (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={disabled}
            onClick={() => onChange(v)}
            className={cn(
              "flex h-9 shrink-0 items-center gap-1.5 rounded-chip px-3.5 text-sm font-semibold transition-all duration-200 disabled:pointer-events-none disabled:opacity-50",
              active
                ? cn(solidTone[tone], "shadow-press")
                : variant === "pill"
                  ? "bg-surface text-fg-muted ring-1 ring-line hover:text-fg hover:ring-line-strong"
                  : "text-fg-muted hover:bg-surface-2 hover:text-fg"
            )}
          >
            {Icon && <Icon className="size-4" />}
            {label}
            {count !== undefined && (count > 0 || !alert) && (
              <span
                className={cn(
                  "min-w-5 rounded-full px-1.5 text-center text-xs tabular-nums leading-5",
                  active ? "bg-current/15" : alert ? solidTone.danger : "bg-surface-2"
                )}
              >
                {countMore ? formatTotal(count, true) : count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export { SegmentedControl, type Option as SegmentedOption }
