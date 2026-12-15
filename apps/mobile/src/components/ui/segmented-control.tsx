import { Pressable, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { cx } from "@/lib/cx";
import { useTheme } from "@/theme/theme-provider";
import { Text } from "./text";

/** A row of options with one selected, like the web's <SegmentedControl>; options may carry an icon. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: string; icon?: LucideIcon }[];
  value: T;
  onChange: (value: T) => void;
  /** Read by screen readers for the whole group. */
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} className="flex-row rounded-chip bg-surface-2 p-1">
      {options.map(({ value: option, label: text, icon: Icon }) => {
        const selected = option === value;
        return (
          <Pressable
            key={option}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option)}
            className={cx("h-9 flex-1 flex-row items-center justify-center gap-1.5 rounded-chip px-2", selected && "bg-surface")}
          >
            {Icon && <Icon size={15} color={selected ? colors["tint-text"] : colors["fg-muted"]} />}
            <Text numberOfLines={1} className={cx("font-body-semibold text-sm", selected ? "text-fg" : "text-fg-muted")}>
              {text}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
