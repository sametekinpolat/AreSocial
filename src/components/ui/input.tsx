import * as React from "react"

import { cn } from "@/lib/utils"

/** Shared field styling for Input, Textarea and select-like triggers. */
export const fieldClassName = cn(
  "w-full min-w-0 rounded-control border border-transparent bg-surface-2 px-4 text-base text-fg",
  "transition-[background-color,border-color,box-shadow] duration-150",
  "placeholder:text-fg-subtle",
  "hover:bg-surface-3",
  "focus-visible:border-tint focus-visible:bg-surface focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-tint-soft",
  "disabled:cursor-not-allowed disabled:opacity-50",
  "aria-invalid:border-danger aria-invalid:ring-4 aria-invalid:ring-danger-soft"
)

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        fieldClassName,
        "h-12 file:mr-3 file:inline-flex file:h-8 file:rounded-chip file:border-0 file:bg-tint-soft file:px-3 file:text-sm file:font-semibold file:text-tint-text md:h-11",
        className
      )}
      {...props}
    />
  )
}

export { Input }
