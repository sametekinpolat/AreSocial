"use client"

import * as React from "react"
import { RadioGroup as RadioGroupPrimitive, ToggleGroup as ToggleGroupPrimitive } from "radix-ui"

const ConfirmContext = React.createContext(false)

/**
 * A single choice (#424): one Tab stop, and arrow keys move between the
 * options and pick them. The look comes from the options' `className`.
 * In a form Radix adds a hidden input after each option, so space options
 * with `gap`, not `space-y`.
 */
function RadioGroup<T extends string>({
  value,
  onValueChange,
  confirm = false,
  ...props
}: Omit<React.ComponentProps<"div">, "defaultValue" | "dir"> & {
  /** Null when nothing is picked, or something that isn't an option. */
  value: T | null
  onValueChange: (value: T) => void
  disabled?: boolean
  /** Arrow keys only move, and Enter or Space picks: for a choice that is saved at once. */
  confirm?: boolean
}) {
  return (
    <ConfirmContext value={confirm}>
      {confirm ? (
        <ToggleGroupPrimitive.Root
          type="single"
          value={value ?? ""}
          // Pressing the picked option again sends an empty value.
          onValueChange={(next) => next && onValueChange(next as T)}
          {...props}
        />
      ) : (
        <RadioGroupPrimitive.Root value={value} onValueChange={(next) => onValueChange(next as T)} {...props} />
      )}
    </ConfirmContext>
  )
}

function RadioGroupItem(props: React.ComponentProps<"button"> & { value: string }) {
  const Item = React.use(ConfirmContext) ? ToggleGroupPrimitive.Item : RadioGroupPrimitive.Item
  return <Item {...props} />
}

export { RadioGroup, RadioGroupItem }
