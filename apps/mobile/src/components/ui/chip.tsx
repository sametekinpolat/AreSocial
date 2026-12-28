import { Pressable, type PressableProps } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { isHexColor, readableForeground } from "@aresocial/shared/design";
import { cx } from "@/lib/cx";
import { useTheme } from "@/theme/theme-provider";
import { Text } from "./text";
import { softBg, softText, solidBg, solidRole, solidText, toneRole, type Tone } from "./tones";

/**
 * A small pill that labels something. Pressable when `onPress` is given, with
 * a larger touch area; to pick from options use `ToggleChip`. `selected` uses
 * the solid tone.
 */
export function Chip({
  label,
  tone = "neutral",
  selected,
  icon: Icon,
  color,
  className,
  style,
  ...props
}: Omit<PressableProps, "children" | "style"> & {
  label: string;
  tone?: Tone;
  selected?: boolean;
  icon?: LucideIcon;
  /** Custom colour, e.g. a post flair's colorHex. Overrides `tone`, like the web's. */
  color?: string | null;
  className?: string;
  style?: object;
}) {
  const { colors } = useTheme();
  const custom = isHexColor(color) ? { background: color, text: readableForeground(color) } : null;
  const iconColor = custom ? custom.text : colors[selected ? solidRole[tone] : toneRole[tone]];
  return (
    <Pressable
      accessibilityRole={props.onPress ? "button" : "text"}
      accessibilityState={props.onPress ? { selected: !!selected } : undefined}
      disabled={!props.onPress}
      hitSlop={props.onPress ? 8 : undefined}
      className={cx(
        "h-7 flex-row items-center gap-1 self-start rounded-chip px-2.5",
        !custom && (selected ? solidBg[tone] : softBg[tone]),
        className
      )}
      style={[custom && { backgroundColor: custom.background }, style]}
      {...props}
    >
      {Icon && <Icon size={13} color={iconColor} strokeWidth={2.4} />}
      <Text
        className={cx("font-body-semibold text-xs", !custom && (selected ? solidText[tone] : softText[tone]))}
        style={custom ? { color: custom.text } : undefined}
      >
        {label}
      </Text>
    </Pressable>
  );
}
