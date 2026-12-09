import * as React from "react"

import { cn } from "@/lib/utils"
import { softTone, type Tone } from "./tones"

type StatTileProps = {
  label: React.ReactNode
  value: React.ReactNode
  tone?: Tone
  icon?: React.ReactNode
  className?: string
} & ({ onClick: () => void; "aria-label"?: string } | { onClick?: undefined })

/** Big number + label. Becomes a button when `onClick` is given. */
function StatTile({ label, value, tone = "neutral", icon, className, ...rest }: StatTileProps) {
  const body = (
    <>
      <span className="flex items-center gap-1.5 text-xs font-semibold opacity-90 [&_svg]:size-3.5">
        {icon}
        {label}
      </span>
      <span className="mt-1 block font-display text-2xl font-bold tabular-nums leading-tight text-fg">{value}</span>
    </>
  )
  const classes = cn(
    "flex flex-col rounded-[1rem] p-3 text-left sm:p-4",
    softTone[tone],
    rest.onClick && "transition-[filter,transform] hover:brightness-[0.97] active:scale-[0.98] dark:hover:brightness-110",
    className
  )
  return rest.onClick ? (
    <button type="button" onClick={rest.onClick} aria-label={rest["aria-label"]} className={classes}>
      {body}
    </button>
  ) : (
    <div className={classes}>{body}</div>
  )
}

export { StatTile }
