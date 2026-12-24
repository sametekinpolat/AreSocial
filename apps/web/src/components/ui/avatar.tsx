"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { initialsFrom } from "@/lib/format"
import { colorFromString, readableForeground } from "@/lib/theme/community-theme"

const SIZES = {
  xs: "size-6 text-[10px]",
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-14 text-lg",
  xl: "size-24 text-3xl",
} as const

type AvatarProps = {
  /** Display name or handle — used for initials, colour and alt text. */
  name: string
  src?: string | null
  size?: keyof typeof SIZES
  /** `round` for people, `squircle` for communities. */
  shape?: "round" | "squircle"
  /** Optional explicit colour (e.g. a community's saved colour). */
  color?: string
  ring?: boolean
  className?: string
}

/**
 * Avatar with image, or a colourful initials fallback whose colour is
 * stable per name — so the same person/community always looks the same.
 * A photo that can't be loaded falls back to the initials.
 */
function Avatar({
  name,
  src,
  size = "md",
  shape = "round",
  color,
  ring = false,
  className,
}: AvatarProps) {
  // The address that failed, not a flag: a new photo is tried again.
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null)
  const photo = src && src !== failedSrc ? src : null
  const bg = color ?? colorFromString(name)
  const fg = readableForeground(bg)

  return (
    <span
      data-slot="avatar"
      className={cn(
        "relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden font-display font-bold leading-none",
        shape === "round" ? "rounded-full" : "rounded-[30%]",
        ring && "ring-2 ring-surface ring-offset-0",
        SIZES[size],
        className
      )}
      style={
        photo
          ? undefined
          : {
              backgroundColor: bg,
              backgroundImage: `linear-gradient(135deg, color-mix(in oklab, ${bg} 70%, white), ${bg} 55%, color-mix(in oklab, ${bg} 80%, black))`,
              color: fg,
            }
      }
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote avatars from OAuth providers
        <img
          // A photo in the server's HTML can fail before React listens for errors.
          ref={(img) => {
            if (img?.complete && img.naturalWidth === 0) setFailedSrc(photo)
          }}
          src={photo}
          alt={name}
          onError={() => setFailedSrc(photo)}
          className="size-full object-cover"
        />
      ) : (
        <span aria-label={name} role="img">
          {initialsFrom(name)}
        </span>
      )}
    </span>
  )
}

export { Avatar }
export type { AvatarProps }
