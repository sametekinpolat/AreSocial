import * as React from "react"

import { cn } from "@/lib/utils"
import { CharCount } from "./char-count"
import { Label } from "./label"
import { ReloadButton } from "./reload-button"

/**
 * Label + control + hint/error, with an optional character counter.
 * Pass the control as children and give it the same `id`.
 */
function Field({
  id,
  label,
  optional,
  hint,
  error,
  count,
  max,
  className,
  labelClassName,
  children,
}: {
  id: string
  label: React.ReactNode
  optional?: boolean
  hint?: React.ReactNode
  error?: React.ReactNode
  count?: number
  max?: number
  className?: string
  labelClassName?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id} className={labelClassName}>
          {label}
          {optional && <span className="font-normal text-fg-subtle"> (optional)</span>}
        </Label>
        {max !== undefined && <CharCount count={count ?? 0} max={max} />}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-sm font-medium text-danger">
          {error}
          <ReloadButton message={error} />
        </p>
      ) : hint ? (
        <p className="text-xs text-fg-subtle">{hint}</p>
      ) : null}
    </div>
  )
}

export { Field, CharCount }
