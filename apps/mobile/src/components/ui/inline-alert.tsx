import type { ReactNode } from "react";
import { View } from "react-native";
import { AlertTriangle, CheckCircle2, Info, XCircle, type LucideIcon } from "lucide-react-native";
import { cx } from "@/lib/cx";
import { useTheme } from "@/theme/theme-provider";
import { Text } from "./text";
import { softBg, softText, toneRole, type Tone } from "./tones";

const ICONS: Record<Tone, LucideIcon> = {
  neutral: Info,
  tint: Info,
  event: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: XCircle,
};

/** A message inside a form or card, announced to screen readers. */
export function InlineAlert({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  const { colors } = useTheme();
  const Icon = ICONS[tone];
  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      className={cx("flex-row items-start gap-2.5 rounded-control px-3.5 py-3", softBg[tone], className)}
    >
      <Icon size={18} color={colors[toneRole[tone]]} />
      {typeof children === "string" ? (
        <Text className={cx("flex-1 font-body-medium text-sm leading-5", softText[tone])}>{children}</Text>
      ) : (
        <View className="flex-1">{children}</View>
      )}
    </View>
  );
}
