import { View } from "react-native";
import { AlertTriangle, CheckCircle2, Info, XCircle, type LucideIcon } from "lucide-react-native";
import { useAnnounceOnIOS } from "@/lib/announce";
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

/** A message inside a form or card. */
export function InlineAlert({
  tone = "neutral",
  announce = tone === "danger",
  children,
  className,
}: {
  tone?: Tone;
  /**
   * Read aloud by screen readers when it appears or changes (#447): errors by
   * default. Turn it on for the result of an action, off for a permanent note.
   */
  announce?: boolean;
  children: string;
  className?: string;
}) {
  useAnnounceOnIOS(announce ? children : null);
  const { colors } = useTheme();
  const Icon = ICONS[tone];
  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion={announce ? "polite" : "none"}
      className={cx("flex-row items-start gap-2.5 rounded-control px-3.5 py-3", softBg[tone], className)}
    >
      <Icon size={18} color={colors[toneRole[tone]]} />
      <Text className={cx("flex-1 font-body-medium text-sm leading-5", softText[tone])}>{children}</Text>
    </View>
  );
}
