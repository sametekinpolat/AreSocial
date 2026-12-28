import * as React from "react"
import { Check } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * A checkbox with its label, and a hint or an error under it. A native
 * input, so it submits with its form ("on" when ticked). The label may hold
 * links; clicking a link follows it without ticking the box.
 */
function Checkbox({
  id,
  label,
  hint,
  error,
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "type" | "id"> & {
  id: string
  label: React.ReactNode
  hint?: React.ReactNode
  error?: React.ReactNode
}) {
  const described = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div className={cn("space-y-1", className)}>
      <div className="flex items-start gap-2.5">
        <span className="relative mt-0.5 inline-flex size-5 shrink-0">
          <input
            id={id}
            type="checkbox"
            aria-invalid={error ? true : undefined}
            aria-describedby={described}
            className={cn(
              "peer size-5 cursor-pointer appearance-none rounded-md border border-line-strong bg-surface-2",
              "transition-[background-color,border-color,box-shadow] duration-150 hover:bg-surface-3",
              "checked:border-tint checked:bg-tint checked:hover:bg-tint",
              "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-tint-soft",
              "disabled:cursor-not-allowed disabled:opacity-50",
              "aria-invalid:border-danger aria-invalid:ring-4 aria-invalid:ring-danger-soft"
            )}
            {...props}
          />
          <Check
            aria-hidden
            strokeWidth={3}
            className="pointer-events-none absolute inset-0.5 size-4 text-tint-fg opacity-0 peer-checked:opacity-100"
          />
        </span>
        <label htmlFor={id} className="cursor-pointer text-sm leading-6 text-fg [&_a]:font-medium [&_a]:text-tint-text [&_a]:underline [&_a]:underline-offset-2">
          {label}
        </label>
      </div>
      {error ? (
        <p id={`${id}-error`} className="pl-7.5 text-sm font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="pl-7.5 text-xs text-fg-subtle">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export { Checkbox }
