"use client"

import * as React from "react"
import Link from "next/link"
import { Tabs as TabsPrimitive, ToggleGroup as ToggleGroupPrimitive } from "radix-ui"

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
  className?: string
}

type Look = {
  /** Colour of the active pill. */
  tone?: "neutral" | "tint"
  /** `pill`: outlined pills. `ghost`: no outline until active (tab bars). */
  variant?: "pill" | "ghost"
  className?: string
  "aria-label": string
}

const BAR_CLASS = "scrollbar-none relative -mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5"

/** Keeps the active pill in view when the bar scrolls sideways. */
function useActiveInView<E extends HTMLElement>(value: string) {
  const barRef = React.useRef<E>(null)

  React.useEffect(() => {
    const bar = barRef.current
    const el = bar?.querySelector<HTMLElement>("[data-active]")
    if (!bar || !el || bar.scrollWidth <= bar.clientWidth) return
    bar.scrollTo({ left: el.offsetLeft - (bar.clientWidth - el.offsetWidth) / 2, behavior: "smooth" })
  }, [value])

  return barRef
}

/** What every pill shares, whatever element it is. */
function pillProps<T extends string>(
  { label, icon: Icon, count, countMore, alert, className }: Option<T>,
  active: boolean,
  { tone = "neutral", variant = "pill" }: Pick<Look, "tone" | "variant">
) {
  return {
    "data-active": active || undefined,
    className: cn(
      "flex h-9 shrink-0 items-center gap-1.5 rounded-chip px-3.5 text-sm font-semibold transition-all duration-200 disabled:pointer-events-none disabled:opacity-50",
      active
        ? cn(solidTone[tone], "shadow-press")
        : variant === "pill"
          ? "bg-surface text-fg-muted ring-1 ring-line hover:text-fg hover:ring-line-strong"
          : "text-fg-muted hover:bg-surface-2 hover:text-fg",
      className
    ),
    children: (
      <>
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
      </>
    ),
  }
}

/**
 * Pills for a single choice (Hot / New / Top, filters). Scrolls sideways on
 * small screens and keeps the active pill in view. One Tab stop: arrow keys
 * only move, and Enter or Space picks, because a pick can load data (#424).
 * For the sections of a page use `SectionTabs`.
 */
function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  tone,
  variant,
  className,
  "aria-label": ariaLabel,
}: Look & {
  options: Option<T>[]
  value: T
  onChange: (value: T) => void
}) {
  const barRef = useActiveInView<HTMLDivElement>(value)

  return (
    <ToggleGroupPrimitive.Root
      ref={barRef}
      type="single"
      value={value}
      // Pressing the picked option again sends an empty value.
      onValueChange={(next) => next && onChange(next as T)}
      aria-label={ariaLabel}
      className={cn(BAR_CLASS, className)}
    >
      {options.map((option) => (
        <ToggleGroupPrimitive.Item
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          {...pillProps(option, option.value === value, { tone, variant })}
        />
      ))}
    </ToggleGroupPrimitive.Root>
  )
}

const SectionContext = React.createContext("")

/**
 * The sections of a page as real tabs (#424): wraps a `SectionTabList` and
 * its `SectionPanel`s. The keys work as in `SegmentedControl`.
 */
function SectionTabs<T extends string>({
  value,
  onChange,
  ...props
}: Omit<React.ComponentProps<"div">, "value" | "onChange" | "defaultValue" | "dir"> & {
  value: T
  onChange: (value: T) => void
}) {
  return (
    <SectionContext value={value}>
      <TabsPrimitive.Root activationMode="manual" value={value} onValueChange={(next) => onChange(next as T)} {...props} />
    </SectionContext>
  )
}

/** The pills of `SectionTabs`. They look like `SegmentedControl`. */
function SectionTabList<T extends string>({
  options,
  tone,
  variant,
  className,
  "aria-label": ariaLabel,
}: Look & { options: Option<T>[] }) {
  const value = React.use(SectionContext)
  const barRef = useActiveInView<HTMLDivElement>(value)

  return (
    <TabsPrimitive.List ref={barRef} aria-label={ariaLabel} className={cn(BAR_CLASS, className)}>
      {options.map((option) => (
        <TabsPrimitive.Trigger
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          // Radix focuses a clicked tab itself, which would show the ring meant for the keyboard.
          onMouseDown={(event) => event.button === 0 && event.currentTarget.focus({ focusVisible: false })}
          {...pillProps(option, option.value === value, { tone, variant })}
        />
      ))}
    </TabsPrimitive.List>
  )
}

/**
 * The content of the open section. One panel can serve every section; give
 * `value` and `forceMount` only to panels that all stay on the page.
 */
function SectionPanel({ value, ...props }: Omit<React.ComponentProps<typeof TabsPrimitive.Content>, "value"> & { value?: string }) {
  const open = React.use(SectionContext)
  // Every section holds controls or text to read, so the panel is no Tab stop of its own.
  return <TabsPrimitive.Content value={value ?? open} tabIndex={undefined} {...props} />
}

/** The same pills as links, for sections with an address of their own. */
function SegmentedLinks<T extends string>({
  options,
  value,
  onNavigate,
  tone,
  variant,
  className,
  "aria-label": ariaLabel,
}: Look & {
  options: (Option<T> & { href: string })[]
  value: T
  /** Runs before a link is followed; `preventDefault` stops it. */
  onNavigate?: (value: T, event: { preventDefault: () => void }) => void
}) {
  const barRef = useActiveInView<HTMLElement>(value)

  return (
    <nav ref={barRef} aria-label={ariaLabel} className={cn(BAR_CLASS, className)}>
      {options.map((option) => (
        <Link
          key={option.value}
          href={option.href}
          aria-current={option.value === value ? "page" : undefined}
          onNavigate={(event) => onNavigate?.(option.value, event)}
          {...pillProps(option, option.value === value, { tone, variant })}
        />
      ))}
    </nav>
  )
}

export { SegmentedControl, SectionTabs, SectionTabList, SectionPanel, SegmentedLinks, type Option as SegmentedOption }
