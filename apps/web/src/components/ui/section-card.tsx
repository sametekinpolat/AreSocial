import * as React from "react"

import { cn } from "@/lib/utils"
import { IconBadge } from "./icon-badge"
import { lineTone, type Tone } from "./tones"

/**
 * Titled surface for a page section (About, Rules, Danger zone…).
 * `tone` tints the border and icon; content goes in children.
 */
function SectionCard({
  title,
  description,
  icon,
  iconTone,
  action,
  tone = "neutral",
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"section">, "title"> & {
  title: React.ReactNode
  description?: React.ReactNode
  icon?: React.ReactNode
  /** Defaults to `tone`, or tint for neutral sections. */
  iconTone?: Tone
  action?: React.ReactNode
  tone?: Tone
}) {
  return (
    <section
      className={cn("rounded-card border bg-surface p-4 shadow-card sm:p-5", lineTone[tone], className)}
      {...props}
    >
      <div className={cn("flex items-start gap-3", children != null && "mb-4")}>
        {icon && (
          <IconBadge tone={iconTone ?? (tone === "neutral" ? "tint" : tone)} size="sm">
            {icon}
          </IconBadge>
        )}
        <div className="min-w-0 flex-1 self-center">
          <h2 className="font-display text-lg font-semibold leading-tight">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-fg-muted">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

export { SectionCard }
