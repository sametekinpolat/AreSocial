import { useState, type ComponentProps } from "react";
import { Pressable, View } from "react-native";
import { Eye, EyeOff, Lightbulb, Ruler, TriangleAlert } from "lucide-react-native";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { Input, Text, solidBg, type Tone } from "@/components/ui";
import type { PasswordStrengthState } from "@/hooks/use-password-strength";
import { cx } from "@/lib/cx";
import { useTheme } from "@/theme/theme-provider";

/** Password input with a show / hide toggle. */
export function PasswordInput({ className, ...props }: Omit<ComponentProps<typeof Input>, "secureTextEntry">) {
  const { colors } = useTheme();
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <View className="justify-center">
      <Input
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoCorrect={false}
        className={cx("pr-12", className)}
        {...props}
      />
      <Pressable
        onPress={() => setVisible((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel={visible ? "Hide password" : "Show password"}
        accessibilityState={{ selected: visible }}
        hitSlop={8}
        className="absolute right-1.5 size-9 items-center justify-center rounded-chip active:bg-surface-3"
      >
        <Icon size={18} color={colors["fg-subtle"]} />
      </Pressable>
    </View>
  );
}

const LEVELS: { label: string; tone: Extract<Tone, "danger" | "warning" | "success"> }[] = [
  { label: "Very weak", tone: "danger" },
  { label: "Weak", tone: "danger" },
  { label: "Fair", tone: "warning" },
  { label: "Strong", tone: "success" },
  { label: "Very strong", tone: "success" },
];

const TEXT_TONE = { danger: "text-danger", warning: "text-warning", success: "text-success" } as const;

/**
 * zxcvbn strength meter, like the web's: a 4-step bar, a rating with the
 * time to crack, and zxcvbn's warning and suggestions.
 */
export function PasswordStrengthMeter({
  password,
  state: { strength, tooShort },
  min = AUTH_LIMITS.passwordMin,
}: {
  password: string;
  state: PasswordStrengthState;
  min?: number;
}) {
  const { colors } = useTheme();
  if (!password) return null;
  const level = strength ? LEVELS[strength.score] : null;
  const filled = strength ? Math.max(1, strength.score) : 0;

  return (
    <View className="gap-2.5">
      <View className="flex-row gap-1" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {[1, 2, 3, 4].map((step) => (
          <View key={step} className={cx("h-1.5 flex-1 rounded-chip", level && step <= filled ? solidBg[level.tone] : "bg-surface-3")} />
        ))}
      </View>
      <View accessibilityLiveRegion="polite" className="gap-1.5">
        <View className="flex-row flex-wrap items-baseline justify-between gap-x-3">
          {level ? (
            <Text
              accessibilityLabel={`Password strength: ${level.label}`}
              className={cx("font-body-semibold text-xs", TEXT_TONE[level.tone])}
            >
              {level.label}
            </Text>
          ) : (
            <Text className="font-body text-xs text-fg-subtle">Checking strength…</Text>
          )}
          {strength && <Text className="font-body text-xs text-fg-subtle">Time to crack: {strength.crackTime}</Text>}
        </View>
        {tooShort && (
          <View className="flex-row items-center gap-1.5">
            <Ruler size={14} color={colors["fg-muted"]} />
            <Text className="font-body text-xs text-fg-muted">Use at least {min} characters.</Text>
          </View>
        )}
        {strength?.warning && (
          <View className="flex-row items-start gap-1.5">
            <TriangleAlert size={14} color={colors[strength.score < 2 ? "danger" : "warning"]} />
            <Text className={cx("flex-1 font-body text-xs", strength.score < 2 ? "text-danger" : "text-warning")}>
              {strength.warning}
            </Text>
          </View>
        )}
        {strength?.suggestions.map((s) => (
          <View key={s} className="flex-row items-start gap-1.5">
            <Lightbulb size={14} color={colors["fg-subtle"]} />
            <Text className="flex-1 font-body text-xs text-fg-subtle">{s}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
