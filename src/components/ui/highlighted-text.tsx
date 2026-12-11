import * as React from "react"

import type { HighlightSegment } from "@/lib/search/query"

/**
 * Text with the words a search matched marked (#54). Segments come from the
 * search service and are rendered as text, never as HTML.
 */
function HighlightedText({ segments, className }: { segments: HighlightSegment[]; className?: string }) {
  return (
    <span className={className}>
      {segments.map((s, i) =>
        s.match ? (
          <mark key={i} className="rounded-[0.25em] bg-tint-soft px-0.5 font-semibold text-tint-text">
            {s.text}
          </mark>
        ) : (
          <React.Fragment key={i}>{s.text}</React.Fragment>
        )
      )}
    </span>
  )
}

export { HighlightedText }
