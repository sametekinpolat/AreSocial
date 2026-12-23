import { View } from "react-native";
import { Tag } from "lucide-react-native";
import type { FlairOption } from "@aresocial/shared/validations/flair";
import { Chip, Text } from "@/components/ui";
import { cx } from "@/lib/cx";
import { useTheme } from "@/theme/theme-provider";

/**
 * Picks one of a community's flairs (#320) for a post, like the web's: the
 * composer, editing a post and moderators' "Flair". `None` is offered unless
 * a flair is required. `current` is a flair the post already has that isn't
 * in `flairs` (retired since), so it can be kept. A picked flair shows in its
 * own colour; nothing when there is nothing to pick.
 */
export function FlairPicker({
  flairs,
  value,
  onChange,
  required = false,
  current,
  disabled,
  className,
}: {
  flairs: FlairOption[];
  value: string | null;
  onChange: (flairId: string | null) => void;
  required?: boolean;
  current?: FlairOption | null;
  disabled?: boolean;
  className?: string;
}) {
  const { colors } = useTheme();
  const options = current && !flairs.some((f) => f.id === current.id) ? [current, ...flairs] : flairs;
  if (options.length === 0) return null;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={required ? "Flair (required)" : "Flair"} className={cx("gap-1.5", className)}>
      <View className="flex-row items-center gap-1.5">
        <Tag size={16} color={colors["fg-muted"]} />
        <Text className="font-body-semibold text-sm text-fg-muted">Flair</Text>
        {!required && <Text className="font-body text-sm text-fg-subtle">(optional)</Text>}
      </View>
      <View className={cx("flex-row flex-wrap gap-2", disabled && "opacity-50")}>
        {!required && (
          <Chip label="None" tone="neutral" selected={value === null} disabled={disabled} onPress={() => onChange(null)} accessibilityRole="radio" accessibilityState={{ checked: value === null, disabled: !!disabled }} />
        )}
        {options.map((flair) => {
          const on = value === flair.id;
          return (
            <Chip
              key={flair.id}
              label={flair.name}
              tone="tint"
              selected={on}
              color={on ? flair.colorHex : null}
              disabled={disabled}
              onPress={() => onChange(flair.id)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled: !!disabled }}
            />
          );
        })}
      </View>
    </View>
  );
}
