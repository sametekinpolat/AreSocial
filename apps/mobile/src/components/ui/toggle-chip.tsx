import { Pressable, type PressableProps } from "react-native";
import { isHexColor, readableForeground } from "@aresocial/shared/design";
import { cx } from "@/lib/cx";
import { Text } from "./text";
import { solidBg, solidText, type Tone } from "./tones";

/**
 * A chip to pick something quickly (a flair, a duration), like the web's
 * <ToggleChip>; use `Chip` for labels. Its touch area is 44 high (#385), so
 * keep `gap-2` between chips, and add `py-1` inside a scrolling row, which
 * cuts off what sticks out.
 */
export function ToggleChip({
  label,
  pressed,
  tone = "tint",
  color,
  accessibilityRole = "button",
  disabled,
  ...props
}: Omit<PressableProps, "children" | "style" | "className"> & {
  label: string;
  pressed: boolean;
  tone?: Tone;
  /** Custom colour while pressed, e.g. a flair's colorHex. Overrides `tone`. */
  color?: string | null;
}) {
  const custom = pressed && isHexColor(color) ? { background: color, text: readableForeground(color) } : null;
  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ [accessibilityRole === "radio" ? "checked" : "selected"]: pressed, disabled: !!disabled }}
      disabled={disabled}
      hitSlop={4}
      className={cx(
        "h-9 flex-row items-center self-start rounded-chip border px-3.5",
        pressed ? "border-transparent" : "border-line bg-surface",
        pressed && !custom && solidBg[tone]
      )}
      style={custom ? { backgroundColor: custom.background } : undefined}
      {...props}
    >
      <Text
        className={cx("font-body-semibold text-sm", !custom && (pressed ? solidText[tone] : "text-fg-muted"))}
        style={custom ? { color: custom.text } : undefined}
      >
        {label}
      </Text>
    </Pressable>
  );
}
