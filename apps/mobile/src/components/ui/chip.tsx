import { Pressable, type PressableProps } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { isHexColor, readableForeground } from "@aresocial/shared/design";
import { cx } from "@/lib/cx";
import { useTheme } from "@/theme/theme-provider";
import { Text } from "./text";
import { softBg, softText, solidBg, solidText, toneRole, type Tone } from "./tones";

/** Icon colours on solid fills; the rest are white, like `solidText`. */
const SOLID_ICON: Partial<Record<Tone, "fg-inverse" | "tint-fg" | "event-fg">> = {
  neutral: "fg-inverse",
  tint: "tint-fg",
  event: "event-fg",
};

/** A small pill. Pressable when `onPress` is given; `selected` uses the solid tone. */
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
  const iconColor = custom ? custom.text : selected ? (SOLID_ICON[tone] ? colors[SOLID_ICON[tone]] : "#ffffff") : colors[toneRole[tone]];
  return (
    <Pressable
      accessibilityRole={props.onPress ? "button" : "text"}
      accessibilityState={props.onPress ? { selected: !!selected } : undefined}
      disabled={!props.onPress}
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
