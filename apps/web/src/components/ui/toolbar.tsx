"use client"

import * as React from "react"
import { Toolbar as ToolbarPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

/**
 * Formatting toolbar: groups of icon buttons split by vertical dividers.
 * Radix handles arrow-key focus between buttons. On phones the row scrolls
 * sideways to stay one thumb-high; from `md` up it wraps onto a second line,
 * so no button is ever hidden behind the edge.
 */
function Toolbar({ className, ...props }: React.ComponentProps<typeof ToolbarPrimitive.Root>) {
  return (
    <ToolbarPrimitive.Root
      data-slot="toolbar"
      className={cn(
        "flex min-w-0 items-center gap-1 overflow-x-auto scrollbar-none md:flex-wrap md:overflow-visible",
        // On phones the last buttons fade out, hinting that the row scrolls.
        "max-md:[mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)] max-md:pr-6",
        className
      )}
      {...props}
    />
  )
}

function ToolbarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return <div role="group" data-slot="toolbar-group" className={cn("flex shrink-0 items-center gap-0.5", className)} {...props} />
}

function ToolbarSeparator({ className, ...props }: React.ComponentProps<typeof ToolbarPrimitive.Separator>) {
  return (
    <ToolbarPrimitive.Separator
      data-slot="toolbar-separator"
      className={cn("mx-1 h-6 w-px shrink-0 bg-line-strong", className)}
      {...props}
    />
  )
}

type ToolbarButtonProps = Omit<React.ComponentProps<typeof ToolbarPrimitive.Button>, "children"> & {
  /** Accessible name, also shown as the tooltip. */
  label: string
  icon: React.ReactNode
  /** Format or mode is on at the cursor. */
  active?: boolean
  /** Small marker in the corner, e.g. "Soon". */
  badge?: string
}

/**
 * Icon button for the toolbar. Mouse presses don't take focus away from the
 * text being edited, so the selection stays where the user left it.
 */
function ToolbarButton({ label, icon, active = false, badge, className, onMouseDown, ...props }: ToolbarButtonProps) {
  return (
    <ToolbarPrimitive.Button
      {...props}
      data-slot="toolbar-button"
      data-active={active || undefined}
      aria-label={badge ? `${label} (${badge.toLowerCase()})` : label}
      aria-pressed={props["aria-pressed"] ?? (active ? true : undefined)}
      title={badge ? `${label} — ${badge.toLowerCase()}` : label}
      onMouseDown={(e) => {
        e.preventDefault()
        onMouseDown?.(e)
      }}
      className={cn(
        "relative flex size-10 shrink-0 items-center justify-center rounded-control text-fg-muted md:size-9",
        "transition-[background-color,color] duration-150 hover:bg-surface-2 hover:text-fg",
        "outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
        "data-active:bg-tint-soft data-active:text-tint-text",
        "disabled:pointer-events-none disabled:opacity-35",
        "[&_svg]:pointer-events-none [&_svg]:size-[18px]",
        className
      )}
    >
      {icon}
      {badge && (
        <span className="absolute -right-0.5 -top-0.5 rounded-chip bg-event px-1 text-[9px] font-bold uppercase leading-[14px] text-event-fg">
          {badge}
        </span>
      )}
    </ToolbarPrimitive.Button>
  )
}

export { Toolbar, ToolbarButton, ToolbarGroup, ToolbarSeparator }
