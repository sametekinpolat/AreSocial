/**
 * Shared colour vocabulary for kit components. Every tone maps to theme
 * tokens (never raw colours), so light/dark and community tints just work.
 */
export type Tone = "neutral" | "tint" | "event" | "success" | "warning" | "danger"

/** Soft background + matching text — icon badges, tiles, alerts. */
export const softTone: Record<Tone, string> = {
  neutral: "bg-surface-2 text-fg-muted",
  tint: "bg-tint-soft text-tint-text",
  event: "bg-event text-event-fg",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
}

/** Solid fill for "on" states — selected chips, switches. */
export const solidTone: Record<Tone, string> = {
  neutral: "bg-fg text-fg-inverse",
  tint: "bg-tint text-tint-fg",
  event: "bg-event text-event-fg",
  success: "bg-success text-fg-inverse",
  warning: "bg-warning text-fg-inverse",
  danger: "bg-danger-fill text-danger-fill-fg",
}

/** Border colour for outlined containers in a tone. */
export const lineTone: Record<Tone, string> = {
  neutral: "border-line",
  tint: "border-tint-line",
  event: "border-event",
  success: "border-success/40",
  warning: "border-warning/40",
  danger: "border-danger/40",
}
