import { Pressable, View } from "react-native";
import { cx } from "@/lib/cx";
import { Text } from "./text";

/** A row of options with one selected, like the web's <SegmentedControl>. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Read by screen readers for the whole group. */
  label: string;
}) {
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} className="flex-row rounded-chip bg-surface-2 p-1">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            className={cx("h-9 flex-1 items-center justify-center rounded-chip", selected && "bg-surface")}
          >
            <Text className={cx("font-body-semibold text-sm", selected ? "text-fg" : "text-fg-muted")}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
