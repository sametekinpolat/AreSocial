import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { readableForeground, isHexColor } from "@/lib/theme/community-theme"

const chipVariants = cva(
  "inline-flex max-w-full items-center gap-1 truncate rounded-chip font-semibold leading-none [&_svg]:size-[1.1em] [&_svg]:shrink-0",
  {
    variants: {
      tone: {
        neutral: "bg-surface-2 text-fg-muted",
        tint: "bg-tint-soft text-tint-text",
        solid: "bg-tint text-tint-fg",
        up: "bg-[color-mix(in_oklab,var(--up)_16%,var(--surface))] text-[color-mix(in_oklab,var(--up)_70%,var(--fg))]",
        down: "bg-[color-mix(in_oklab,var(--down)_14%,var(--surface))] text-[color-mix(in_oklab,var(--down)_75%,var(--fg))]",
        event: "bg-event text-event-fg",
        success: "bg-success-soft text-success",
        warning: "bg-warning-soft text-warning",
        danger: "bg-danger-soft text-danger",
        outline: "border border-line-strong text-fg-muted",
        /** On top of photos and video: dark glass, readable on any image. */
        overlay: "bg-overlay text-white backdrop-blur-md",
      },
      size: {
        sm: "h-6 px-2.5 text-xs",
        md: "h-8 px-3 text-sm",
      },
    },
    defaultVariants: { tone: "neutral", size: "sm" },
  }
)

type ChipProps = Omit<React.ComponentProps<"span">, "color"> &
  VariantProps<typeof chipVariants> & {
    /** Custom colour, e.g. a post flair's colorHex. Overrides `tone`. */
    color?: string | null
  }

function Chip({ className, tone, size, color, style, ...props }: ChipProps) {
  const custom = isHexColor(color)
    ? { backgroundColor: color, color: readableForeground(color), ...style }
    : style

  return (
    <span
      data-slot="chip"
      className={cn(chipVariants({ tone: isHexColor(color) ? undefined : tone, size }), className)}
      style={custom}
      {...props}
    />
  )
}

export { Chip, chipVariants }
