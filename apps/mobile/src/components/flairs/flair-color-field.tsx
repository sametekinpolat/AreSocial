import { Pressable, View } from "react-native";
import { Check } from "lucide-react-native";
import { COMMUNITY_SWATCHES, isHexColor } from "@aresocial/shared/design";
import { Input, Text } from "@/components/ui";
import { useAnnounceOnIOS } from "@/lib/announce";
import { cx } from "@/lib/cx";

const INVALID_COLOR = "Use a colour like #47A0FF.";

/**
 * A flair's colour (#320), like the web's: any `#RRGGBB`, with the community
 * swatches as one-tap presets, or Auto for the community's own colour.
 * `value` is what was typed, so a half-typed hex isn't lost; check it with
 * `isHexColor`.
 */
export function FlairColorField({ value, onChange, disabled }: { value: string; onChange: (value: string) => void; disabled?: boolean }) {
  const typed = value.trim();
  const invalid = typed !== "" && !isHexColor(typed);
  useAnnounceOnIOS(invalid ? INVALID_COLOR : null);
  return (
    <View className="gap-2">
      <View accessibilityRole="radiogroup" accessibilityLabel="Preset colours" className="flex-row flex-wrap gap-3">
        <Swatch label="Community colour" on={typed === ""} disabled={disabled} onPress={() => onChange("")} className="w-auto bg-tint-soft px-3">
          <Text className="font-body-semibold text-xs text-tint-text">Auto</Text>
        </Swatch>
        {COMMUNITY_SWATCHES.map((hex) => (
          <Swatch key={hex} label={hex} on={typed.toUpperCase() === hex} disabled={disabled} onPress={() => onChange(hex)} color={hex} />
        ))}
      </View>
      <View className="flex-row items-center gap-2">
        <View className="size-11 rounded-control border border-line" style={isHexColor(typed) ? { backgroundColor: typed } : undefined} />
        <View className="w-36">
          <Input
            value={value}
            onChangeText={(v) => onChange(v.slice(0, 7))}
            placeholder="#47A0FF"
            accessibilityLabel="Flair colour"
            invalid={invalid}
            editable={!disabled}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={7}
            className="font-mono"
          />
        </View>
      </View>
      {invalid && (
        <Text variant="small" className="text-danger" accessibilityLiveRegion="polite">
          {INVALID_COLOR}
        </Text>
      )}
    </View>
  );
}

function Swatch({
  label,
  on,
  color,
  disabled,
  onPress,
  className,
  children,
}: {
  label: string;
  on: boolean;
  color?: string;
  disabled?: boolean;
  onPress: () => void;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: on, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      className={cx("size-8 items-center justify-center rounded-full", on && "border-2 border-fg", disabled && "opacity-50", className)}
      style={color ? { backgroundColor: color } : undefined}
    >
      {children ?? (on && <Check size={16} color="#ffffff" />)}
    </Pressable>
  );
}
