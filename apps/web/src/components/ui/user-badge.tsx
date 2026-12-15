"use client"

import * as React from "react"
import {
  BookOpen,
  Briefcase,
  FlaskConical,
  GraduationCap,
  Heart,
  Landmark,
  Palette,
  Shield,
  Sparkles,
  Star,
  Wrench,
  type LucideIcon,
} from "lucide-react"
import type { BadgeColor, BadgeDisplay, BadgeIcon } from "@aresocial/shared/badges"

import { cn } from "@/lib/utils"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"
import { softTone } from "./tones"

/** The kit's icon for each badge icon name (#138). */
export const BADGE_ICON_COMPONENTS: Record<BadgeIcon, LucideIcon> = {
  "graduation-cap": GraduationCap,
  "book-open": BookOpen,
  flask: FlaskConical,
  briefcase: Briefcase,
  landmark: Landmark,
  sparkles: Sparkles,
  star: Star,
  heart: Heart,
  wrench: Wrench,
  palette: Palette,
  shield: Shield,
}

/** Badge colours are palette tones, so they follow light, dark and community themes. */
const COLOR: Record<BadgeColor, string> = softTone

type UserBadgeProps = {
  badge: Pick<BadgeDisplay, "name" | "description" | "icon" | "color">
  /** `inline`: an icon next to a name. `full`: icon and name, for profiles. */
  variant?: "inline" | "full"
  className?: string
}

/**
 * A user's badge (#138). Display only. Tapping or focusing it shows the
 * description, so it works with touch, mouse and keyboard; screen readers
 * get the name and description from its label.
 */
export function UserBadge({ badge, variant = "inline", className }: UserBadgeProps) {
  const Icon = BADGE_ICON_COMPONENTS[badge.icon] ?? Star
  const label = `${badge.name}: ${badge.description}`
  return (
    <Popover>
      <PopoverTrigger
        type="button"
        aria-label={label}
        data-slot="user-badge"
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "inline-flex shrink-0 items-center gap-1 rounded-chip align-middle font-semibold leading-none outline-none transition-opacity hover:opacity-85 focus-visible:ring-2 focus-visible:ring-tint [&_svg]:shrink-0",
          COLOR[badge.color],
          variant === "inline" ? "size-[18px] justify-center [&_svg]:size-3" : "h-7 px-2.5 text-xs [&_svg]:size-3.5",
          className
        )}
      >
        <Icon aria-hidden />
        {variant === "full" && <span>{badge.name}</span>}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-3 text-sm">
        <p className="flex items-center gap-2 font-semibold">
          <span className={cn("inline-flex size-6 items-center justify-center rounded-full [&_svg]:size-3.5", COLOR[badge.color])}>
            <Icon aria-hidden />
          </span>
          {badge.name}
        </p>
        <p className="mt-1.5 text-fg-muted">{badge.description}</p>
      </PopoverContent>
    </Popover>
  )
}
