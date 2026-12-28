import { useCallback, useEffect, useRef, type ComponentRef } from "react";
import { Pressable, ScrollView, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { cx } from "@/lib/cx";
import { useTheme } from "@/theme/theme-provider";
import { Text } from "./text";
import { softBg, softText, solidBg, solidRole, solidText, toneRole } from "./tones";

/**
 * A row of options with one selected, like the web's <SegmentedControl>;
 * options may carry an icon. Each is as wide as its label needs and grows to
 * fill the row; when they don't fit, the row scrolls sideways and keeps the
 * selected one in view (#385).
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  compact,
}: {
  /** `alert` shows an option in red: something waits there. */
  options: readonly { value: T; label: string; icon?: LucideIcon; alert?: boolean }[];
  value: T;
  onChange: (value: T) => void;
  /** Read by screen readers for the whole group. */
  label: string;
  /** Less space beside the labels, for a row that would just miss fitting a small phone. */
  compact?: boolean;
}) {
  const { colors } = useTheme();
  const bar = useRef<ComponentRef<typeof ScrollView>>(null);
  const barWidth = useRef(0);
  const places = useRef(new Map<T, { x: number; width: number }>());

  const show = useCallback((option: T, animated: boolean) => {
    const place = places.current.get(option);
    if (!place || !barWidth.current) return;
    bar.current?.scrollTo({ x: Math.max(0, place.x - (barWidth.current - place.width) / 2), animated });
  }, []);
  useEffect(() => show(value, true), [show, value]);

  return (
    <View accessibilityRole="tablist" accessibilityLabel={label}>
      <ScrollView
        ref={bar}
        horizontal
        showsHorizontalScrollIndicator={false}
        alwaysBounceHorizontal={false}
        keyboardShouldPersistTaps="handled"
        className="rounded-chip bg-surface-2"
        // The padding is inside the scroll view, so the options' touch areas can use it.
        contentContainerClassName="grow p-1"
        onLayout={(e) => {
          barWidth.current = e.nativeEvent.layout.width;
          show(value, false);
        }}
      >
        {options.map(({ value: option, label: text, icon: Icon, alert }) => {
          const selected = option === value;
          const color = alert ? colors[selected ? solidRole.danger : toneRole.danger] : colors[selected ? "tint-text" : "fg-muted"];
          return (
            <Pressable
              key={option}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => onChange(option)}
              onLayout={(e) => {
                const { x, width } = e.nativeEvent.layout;
                places.current.set(option, { x, width });
                if (selected) show(option, false);
              }}
              hitSlop={{ top: 4, bottom: 4 }}
              className={cx(
                "h-9 grow flex-row items-center justify-center gap-1.5 rounded-chip",
                compact ? "px-1.5" : "px-2.5",
                alert ? (selected ? solidBg.danger : softBg.danger) : selected && "bg-surface"
              )}
            >
              {Icon && <Icon size={15} color={color} />}
              <Text
                numberOfLines={1}
                className={cx("font-body-semibold text-sm", alert ? (selected ? solidText.danger : softText.danger) : selected ? "text-fg" : "text-fg-muted")}
              >
                {text}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
