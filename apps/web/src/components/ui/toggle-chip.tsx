"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { solidTone, type Tone } from "./tones"

/** The chip's look, for links that act as toggle chips (filters kept in the URL). */
function toggleChipClass(pressed: boolean, tone: Tone = "tint", className?: string) {
  return cn(
    "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-chip px-3.5 text-sm font-semibold transition-colors disabled:opacity-50 [&_svg]:size-4",
    pressed ? solidTone[tone] : "bg-surface text-fg-muted ring-1 ring-line hover:text-fg hover:ring-line-strong",
    className
  )
}

/** Pressable chip for quick picks (durations, filters). */
function ToggleChip({
  pressed,
  tone = "tint",
  className,
  ...props
}: React.ComponentProps<"button"> & { pressed: boolean; tone?: Tone }) {
  return <button type="button" aria-pressed={pressed} className={toggleChipClass(pressed, tone, className)} {...props} />
}

export { ToggleChip, toggleChipClass }
