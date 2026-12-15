import { useId } from "react"

import { cn } from "@/lib/utils"

/**
 * AreSocial mark: a speech bubble in the brand spectrum with a zest "spark".
 * Drawn in SVG so it stays crisp and themable.
 */
export function LogoMark({ className }: { className?: string }) {
  // Unique id: a shared id breaks when another copy of the logo is hidden.
  const gradientId = `are-spectrum-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  return (
    <svg
      viewBox="0 0 40 40"
      className={cn("size-9 shrink-0", className)}
      aria-hidden
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#47FCFF" />
          <stop offset="0.45" stopColor="#47A0FF" />
          <stop offset="1" stopColor="#4A47FF" />
        </linearGradient>
      </defs>
      <path
        d="M20 3.5c9.4 0 16.5 6.6 16.5 15s-7.1 15-16.5 15c-1.9 0-3.7-.3-5.4-.8L7 36.2c-.9.4-1.8-.4-1.5-1.3l1.9-6.1C5 26.1 3.5 22.5 3.5 18.5c0-8.4 7.1-15 16.5-15Z"
        fill={`url(#${gradientId})`}
      />
      <path
        d="M14.2 24.6 19 12.3c.3-.8 1.5-.8 1.9 0l4.8 12.3M16 20.1h8"
        fill="none"
        stroke="#fff"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="33" cy="7" r="4.2" fill="#FCFF47" stroke="#101a2d" strokeWidth="1.4" />
    </svg>
  )
}

export function Logo({
  className,
  compact = false,
}: {
  className?: string
  /** Hide the wordmark (icon only). */
  compact?: boolean
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      {!compact && (
        <span className="font-display text-[1.35rem] font-extrabold leading-none tracking-[-0.035em]">
          are<span className="text-spectrum">social</span>
        </span>
      )}
      <span className="sr-only">AreSocial</span>
    </span>
  )
}
