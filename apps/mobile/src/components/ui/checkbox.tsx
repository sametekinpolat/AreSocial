import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Check } from "lucide-react-native";
import { useAnnounceOnIOS } from "@/lib/announce";
import { cx } from "@/lib/cx";
import { useTheme } from "@/theme/theme-provider";
import { Text } from "./text";

/**
 * A checkbox with its label, and a hint or an error under it, like the
 * web's <Checkbox>. The label may hold link <Text>s with their own onPress;
 * tapping one follows it without ticking the box.
 */
export function Checkbox({
  checked,
  onChange,
  label,
  hint,
  error,
  disabled,
  accessibilityLabel,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  hint?: string;
  error?: string | null;
  disabled?: boolean;
  /** Read by screen readers when `label` holds more than plain text. */
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  useAnnounceOnIOS(error);
  return (
    <View className="gap-1">
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked, disabled }}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={error ?? undefined}
        disabled={disabled}
        onPress={() => onChange(!checked)}
        hitSlop={{ top: 8, bottom: 8 }}
        className={cx("flex-row items-start gap-2.5 py-0.5", disabled && "opacity-50")}
      >
        <View
          className={cx(
            "mt-0.5 size-5 items-center justify-center rounded-md border",
            checked ? "border-tint bg-tint" : error ? "border-danger bg-surface-2" : "border-line-strong bg-surface-2"
          )}
        >
          {checked && <Check size={14} strokeWidth={3} color={colors["tint-fg"]} />}
        </View>
        <Text variant="body" className="flex-1">
          {label}
        </Text>
      </Pressable>
      {error ? (
        <Text variant="small" className="pl-7.5 text-danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small" className="pl-7.5">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
