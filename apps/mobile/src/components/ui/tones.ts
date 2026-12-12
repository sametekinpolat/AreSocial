/**
 * Shared colour vocabulary for kit components, the same as the web's
 * `components/ui/tones.ts`. Every tone maps to theme roles (never raw
 * colours), so light/dark and community tints just work.
 */
export type Tone = "neutral" | "tint" | "event" | "success" | "warning" | "danger";

/** Soft background: icon badges, tiles, alerts. */
export const softBg: Record<Tone, string> = {
  neutral: "bg-surface-2",
  tint: "bg-tint-soft",
  event: "bg-event",
  success: "bg-success-soft",
  warning: "bg-warning-soft",
  danger: "bg-danger-soft",
};

/** Text that sits on `softBg`. */
export const softText: Record<Tone, string> = {
  neutral: "text-fg-muted",
  tint: "text-tint-text",
  event: "text-event-fg",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};

/** Solid fill for "on" states: selected chips, switches. */
export const solidBg: Record<Tone, string> = {
  neutral: "bg-fg",
  tint: "bg-tint",
  event: "bg-event",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger-fill",
};

/** Text that sits on `solidBg`. */
export const solidText: Record<Tone, string> = {
  neutral: "text-fg-inverse",
  tint: "text-tint-fg",
  event: "text-event-fg",
  success: "text-white",
  warning: "text-white",
  danger: "text-white",
};

/** Theme role names for each tone, for icons that need a raw colour. */
export const toneRole = {
  neutral: "fg-muted",
  tint: "tint-text",
  event: "event-fg",
  success: "success",
  warning: "warning",
  danger: "danger",
} as const satisfies Record<Tone, string>;
