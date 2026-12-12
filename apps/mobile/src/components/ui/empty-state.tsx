import type { ReactNode } from "react";
import { View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { cx } from "@/lib/cx";
import { useTheme } from "@/theme/theme-provider";
import { Text } from "./text";
import { softBg, toneRole, type Tone } from "./tones";

/** "Nothing here yet" or "couldn't load": an icon, a title, a line of help and an action, like the web's. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  tone = "tint",
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  const { colors } = useTheme();
  return (
    <View className={cx("items-center gap-3 rounded-card border border-dashed border-line-strong px-6 py-10", className)}>
      <View className={cx("size-12 items-center justify-center rounded-control", softBg[tone])}>
        <Icon size={24} color={colors[toneRole[tone]]} />
      </View>
      <Text variant="heading" accessibilityRole="header" className="text-center">
        {title}
      </Text>
      {description && (
        <Text variant="muted" className="text-center">
          {description}
        </Text>
      )}
      {action}
    </View>
  );
}
