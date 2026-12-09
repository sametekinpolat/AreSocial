import * as React from "react"

import { cn } from "@/lib/utils"
import { communityThemeStyle, resolveCommunityColor } from "@/lib/theme/community-theme"

/**
 * Scopes the tint colour to one community. Every themed component inside
 * (primary buttons, links, chips, focus rings, soft fills) follows it.
 *
 * `color` is the moderator-chosen colour (future). When missing we use the
 * community's stable default colour.
 */
export function CommunityTheme({
  name,
  color,
  as: Comp = "div",
  className,
  style,
  children,
  ...props
}: {
  name: string
  color?: string | null
  as?: React.ElementType
} & Omit<React.HTMLAttributes<HTMLElement>, "color">) {
  const resolved = resolveCommunityColor(name, color)
  return (
    <Comp
      data-community-theme={name}
      className={cn(className)}
      style={{ ...communityThemeStyle(resolved), ...style }}
      {...props}
    >
      {children}
    </Comp>
  )
}
