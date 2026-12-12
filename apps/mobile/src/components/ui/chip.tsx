import { Pressable, type PressableProps } from "react-native";
import { cx } from "@/lib/cx";
import { Text } from "./text";
import { softBg, softText, solidBg, solidText, type Tone } from "./tones";

/** A small pill. Pressable when `onPress` is given; `selected` uses the solid tone. */
export function Chip({
  label,
  tone = "neutral",
  selected,
  className,
  ...props
}: Omit<PressableProps, "children"> & { label: string; tone?: Tone; selected?: boolean; className?: string }) {
  return (
    <Pressable
      accessibilityRole={props.onPress ? "button" : "text"}
      accessibilityState={props.onPress ? { selected: !!selected } : undefined}
      disabled={!props.onPress}
      className={cx("h-8 flex-row items-center rounded-chip px-3", selected ? solidBg[tone] : softBg[tone], className)}
      {...props}
    >
      <Text className={cx("font-body-semibold text-[13px]", selected ? solidText[tone] : softText[tone])}>{label}</Text>
    </Pressable>
  );
}
