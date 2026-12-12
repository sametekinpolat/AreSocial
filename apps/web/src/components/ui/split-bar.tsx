import * as React from "react"

import { cn } from "@/lib/utils"
import { formatCount } from "@/lib/format"
import { solidTone, type Tone } from "./tones"

type Segment = { label: string; value: number; tone: Tone }

/** Horizontal bar split by share, with a legend underneath. */
function SplitBar({ segments, className }: { segments: Segment[]; className?: string }) {
  const parts = segments.map((s) => ({ ...s, share: Math.max(0, s.value) }))
  const total = parts.reduce((sum, s) => sum + s.share, 0)

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
        {total > 0 &&
          parts.map((s) => (
            <span
              key={s.label}
              className={cn("h-full first:rounded-l-full last:rounded-r-full", solidTone[s.tone])}
              style={{ width: `${(s.share / total) * 100}%` }}
            />
          ))}
      </div>
      <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {segments.map((s) => (
          <div key={s.label} className="flex items-center gap-1.5">
            <span aria-hidden className={cn("size-2.5 rounded-full", solidTone[s.tone])} />
            <dt className="text-fg-muted">{s.label}</dt>
            <dd className="font-semibold tabular-nums">{formatCount(s.value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export { SplitBar }
