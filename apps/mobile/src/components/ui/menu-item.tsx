import { Pressable } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { cx } from "@/lib/cx";
import { useTheme } from "@/theme/theme-provider";
import { Text } from "./text";

/** A row in an options sheet (post or comment menu); `danger` for destructive actions. */
export function MenuItem({ icon: Icon, label, onPress, danger }: { icon: LucideIcon; label: string; onPress: () => void; danger?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className="h-12 flex-row items-center gap-3 rounded-control px-2 active:bg-surface-2">
      <Icon size={20} color={danger ? colors.danger : colors["fg-muted"]} />
      <Text className={cx("font-body-semibold text-[15px]", danger ? "text-danger" : "text-fg")}>{label}</Text>
    </Pressable>
  );
}
