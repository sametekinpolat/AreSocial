import * as React from "react"
import { AlertCircle, CheckCircle2, Info } from "lucide-react"

import { cn } from "@/lib/utils"
import { ReloadButton } from "./reload-button"
import { softTone } from "./tones"

type AlertTone = "success" | "danger" | "info"

const ICON = { success: CheckCircle2, danger: AlertCircle, info: Info }

/** One-line result or warning shown next to a form or action. */
function InlineAlert({
  tone = "info",
  className,
  children,
  ...props
}: React.ComponentProps<"p"> & { tone?: AlertTone }) {
  const Icon = ICON[tone]
  return (
    <p
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-control px-3 py-2.5 text-sm font-medium",
        softTone[tone === "info" ? "tint" : tone],
        className
      )}
      {...props}
    >
      <Icon className="mt-px size-4 shrink-0" />
      <span className="min-w-0">
        {children}
        <ReloadButton message={children} />
      </span>
    </p>
  )
}

/** Shape most server actions return. */
type ActionMessage = { type: "error" | "success"; text: string } | null

/** Renders an `ActionMessage` (or nothing). */
function ActionAlert({ message, className }: { message: ActionMessage; className?: string }) {
  if (!message) return null
  return (
    <InlineAlert tone={message.type === "error" ? "danger" : "success"} className={className}>
      {message.text}
    </InlineAlert>
  )
}

export { InlineAlert, ActionAlert, type ActionMessage }
