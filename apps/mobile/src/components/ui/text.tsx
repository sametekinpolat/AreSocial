import { Text as RNText, type TextProps } from "react-native";
import { cx } from "@/lib/cx";

/**
 * Typography. `display` and `title` use the display face (Bricolage
 * Grotesque) like the web's headings; the rest use the body face (Figtree).
 */
const VARIANTS = {
  display: "font-display text-3xl text-fg tracking-tight",
  title: "font-display text-2xl text-fg tracking-tight",
  heading: "font-display-semibold text-lg text-fg",
  body: "font-body text-[15px] leading-6 text-fg",
  strong: "font-body-semibold text-[15px] leading-6 text-fg",
  muted: "font-body text-[15px] leading-6 text-fg-muted",
  small: "font-body text-sm text-fg-muted",
  label: "font-body-semibold text-sm text-fg",
  link: "font-body-semibold text-[15px] text-tint-text",
} as const;

export type TextVariant = keyof typeof VARIANTS;

export function Text({ variant = "body", className, ...props }: TextProps & { variant?: TextVariant; className?: string }) {
  return <RNText className={cx(VARIANTS[variant], className)} {...props} />;
}
