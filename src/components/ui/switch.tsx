"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

type SwitchProps = Omit<React.ComponentProps<"button">, "onChange"> & {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}

/** On/off switch. Uses the current tint when on. */
function Switch({ checked, onCheckedChange, className, ...props }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors duration-200 disabled:opacity-50",
        checked ? "bg-tint" : "bg-surface-3",
        className
      )}
      {...props}
    >
      <span
        className={cn(
          "size-5 rounded-full bg-white shadow-press transition-transform duration-200 ease-pop",
          checked ? "translate-x-[1.125rem]" : "translate-x-0.5"
        )}
      />
    </button>
  )
}

/** Switch with a label and hint in a tappable card. */
function SwitchCard({
  label,
  hint,
  checked,
  onCheckedChange,
  disabled,
  className,
}: {
  label: React.ReactNode
  hint?: React.ReactNode
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
  className?: string
}) {
  const id = React.useId()
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-control border px-3 py-2.5 transition-colors has-disabled:cursor-default has-disabled:opacity-60",
        checked ? "border-tint-line bg-tint-softer" : "border-line bg-surface hover:border-line-strong",
        className
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold leading-tight">{label}</span>
        {hint && <span className="mt-0.5 block text-xs text-fg-subtle">{hint}</span>}
      </span>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} />
    </label>
  )
}

export { Switch, SwitchCard }
