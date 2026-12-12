import * as React from "react"

import { cn } from "@/lib/utils"
import { solidTone, type Tone } from "./tones"

/**
 * Small solid icon pinned to the bottom-right of an avatar (or any square
 * visual) — e.g. what kind of notification this is.
 */
function CornerBadge({
  icon,
  tone = "tint",
  label,
  className,
  children,
}: {
  icon: React.ReactNode
  tone?: Tone
  /** Read by screen readers; the icon itself is decorative. */
  label?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      {children}
      <span
        role={label ? "img" : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
        className={cn(
          "absolute -bottom-1 -right-1 flex size-5 items-center justify-center rounded-full ring-2 ring-surface [&_svg]:size-3",
          solidTone[tone]
        )}
      >
        {icon}
      </span>
    </span>
  )
}

export { CornerBadge }
