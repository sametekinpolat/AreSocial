import * as React from "react"

import { cn } from "@/lib/utils"
import { IconBadge } from "./icon-badge"

/**
 * Friendly empty state with a playful brand "sticker" behind the icon.
 */
function EmptyState({
  icon,
  title,
  description,
  action,
  size = "md",
  className,
}: {
  icon?: React.ReactNode
  title: string
  description?: string
  action?: React.ReactNode
  /** `sm`: quieter version for inside tabs and sections. */
  size?: "sm" | "md"
  className?: string
}) {
  if (size === "sm") {
    return (
      <div
        className={cn(
          "flex flex-col items-center gap-2 rounded-card border border-dashed border-line-strong bg-surface/60 px-6 py-10 text-center",
          className
        )}
      >
        {icon && <IconBadge size="lg">{icon}</IconBadge>}
        <p className="mt-1 font-semibold">{title}</p>
        {description && <p className="max-w-xs text-sm text-fg-muted">{description}</p>}
        {action && <div className="mt-1">{action}</div>}
      </div>
    )
  }

  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-card border border-dashed border-line-strong bg-surface/60 px-6 py-12 text-center",
        className
      )}
    >
      {icon && (
        <div className="relative mb-2">
          <span className="absolute -left-3 -top-2 size-8 rounded-full bg-brand-zest" aria-hidden />
          <span className="absolute -bottom-2 -right-3 size-6 rounded-full bg-brand-coral" aria-hidden />
          <div className="relative flex size-16 rotate-[-6deg] items-center justify-center rounded-[1.4rem] bg-spectrum text-white shadow-float [&_svg]:size-7">
            {icon}
          </div>
        </div>
      )}
      <p className="font-display text-xl font-semibold tracking-tight">{title}</p>
      {description && <p className="max-w-xs text-[15px] text-fg-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export { EmptyState }
