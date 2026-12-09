import * as React from "react"

import { cn } from "@/lib/utils"

/** Pulsing placeholder block. Tinted, so it follows community colours too. */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden
      className={cn(
        "animate-pulse rounded-control bg-[color-mix(in_oklab,var(--tint)_12%,var(--surface-3))]",
        className
      )}
      {...props}
    />
  )
}

/** A few lines of text; the last one is shorter. */
function SkeletonText({ lines = 2, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn("space-y-2", className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn("h-3.5 rounded-full", i === lines - 1 && lines > 1 ? "w-3/5" : "w-full")} />
      ))}
    </div>
  )
}

/**
 * Announces loading to screen readers once, and hides the placeholder shapes.
 * Wrap a whole loading screen in it.
 */
function LoadingRegion({ label = "Loading", className, children }: { label?: string; className?: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-live="polite" aria-busy className={className}>
      <span className="sr-only">{label}…</span>
      {children}
    </div>
  )
}

export { Skeleton, SkeletonText, LoadingRegion }
