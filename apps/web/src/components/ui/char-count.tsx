"use client"

import * as React from "react"
import { charCountMessage, charCountStage } from "@aresocial/shared/char-count"

import { cn } from "@/lib/utils"

/** How long typing pauses before the counter speaks. */
const PAUSE_MS = 1000

/**
 * What screen readers hear of a counter: only when it reaches another stage,
 * after a pause in typing (#424). Keep it on the page while the visible
 * counter comes and goes.
 */
function CharCountAnnouncement({ count, max }: { count: number; max: number }) {
  const stage = charCountStage(count, max)
  // Text that was there from the start is not news.
  const announced = React.useRef(stage)
  const [message, setMessage] = React.useState("")

  React.useEffect(() => {
    const timer = setTimeout(() => {
      // Also clears an older message, whose number is no longer right.
      setMessage(stage === announced.current ? "" : charCountMessage(count, max))
      announced.current = stage
    }, PAUSE_MS)
    return () => clearTimeout(timer)
  }, [count, max, stage])

  return (
    <span aria-live="polite" className="sr-only">
      {message}
    </span>
  )
}

/** "120/500" counter; turns warning colour past 90%. */
function CharCount({ count, max, className }: { count: number; max: number; className?: string }) {
  return (
    <>
      <span
        className={cn("text-xs tabular-nums", charCountStage(count, max) === "room" ? "text-fg-subtle" : "text-warning", className)}
      >
        {count}/{max}
      </span>
      <CharCountAnnouncement count={count} max={max} />
    </>
  )
}

export { CharCount, CharCountAnnouncement }
