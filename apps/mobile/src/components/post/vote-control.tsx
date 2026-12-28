import { useEffect } from "react";
import { Pressable, View } from "react-native";
import * as Haptics from "expo-haptics";
import { ArrowBigDown, ArrowBigUp, type LucideIcon } from "lucide-react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import { mixOklab } from "@aresocial/shared/design";
import { formatCount } from "@aresocial/shared/format";
import { Text } from "@/components/ui";
import { cx } from "@/lib/cx";
import type { VoteValue } from "@/lib/votes";
import { useTheme } from "@/theme/theme-provider";

/**
 * A light tap. iOS skips it when System Haptics is off. On Android it uses
 * the vibration motor directly, so it works even with touch feedback off
 * (Android's touch-feedback haptics did nothing on a test phone in Expo Go).
 */
export function tapFeedback() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

/**
 * The web's vote pill (#176): ▲ score ▼. Up glows in the up colour, down in
 * the down colour, and the pressed arrow pops (not with reduced motion).
 */
export function VoteControl({
  score,
  myVote,
  onVote,
  disabled,
  size = "md",
}: {
  score: number;
  myVote: VoteValue | null;
  onVote: (value: VoteValue) => void;
  disabled?: boolean;
  /** `sm` for comments, like the web's. */
  size?: "sm" | "md";
}) {
  const { colors } = useTheme();
  const background =
    myVote === 1 ? mixOklab(colors.up, 16, colors.surface) : myVote === -1 ? mixOklab(colors.down, 14, colors.surface) : colors["surface-2"];
  const scoreColor =
    myVote === 1 ? mixOklab(colors.up, 70, colors.fg) : myVote === -1 ? mixOklab(colors.down, 75, colors.fg) : colors.fg;

  const press = (value: VoteValue) => {
    tapFeedback();
    onVote(value);
  };

  return (
    <View style={{ backgroundColor: background }} className={cx("flex-row items-center rounded-chip", size === "sm" ? "h-8" : "h-10")}>
      <VoteButton icon={ArrowBigUp} label="Upvote" active={myVote === 1} color={colors.up} onPress={() => press(1)} disabled={disabled} size={size} />
      <Text
        accessibilityLiveRegion="polite"
        accessibilityLabel={`Score ${score}`}
        style={{ color: scoreColor, fontVariant: ["tabular-nums"] }}
        className="min-w-6 text-center font-display text-sm"
      >
        {formatCount(score)}
      </Text>
      <VoteButton icon={ArrowBigDown} label="Downvote" active={myVote === -1} color={colors.down} onPress={() => press(-1)} disabled={disabled} size={size} />
    </View>
  );
}

function VoteButton({
  icon: Icon,
  label,
  active,
  color,
  onPress,
  disabled,
  size,
}: {
  icon: LucideIcon;
  label: string;
  active: boolean;
  color: string;
  onPress: () => void;
  disabled?: boolean;
  size: "sm" | "md";
}) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const rotate = useSharedValue(0);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }, { rotate: `${rotate.value}deg` }] }));

  // Pops when this arrow becomes the vote, like the web's `vote-pop`.
  useEffect(() => {
    if (!active || reduced) return;
    scale.set(withSequence(withTiming(1.35, { duration: 130 }), withTiming(1, { duration: 190 })));
    rotate.set(withSequence(withTiming(-6, { duration: 130 }), withTiming(0, { duration: 190 })));
  }, [active, reduced, scale, rotate]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      hitSlop={size === "sm" ? { top: 6, bottom: 6, left: 2, right: 2 } : 4}
      style={({ pressed }) => ({
        backgroundColor: pressed ? mixOklab(color, 14, colors.surface) : "transparent",
        opacity: disabled ? 0.4 : 1,
      })}
      className={cx("items-center justify-center rounded-full", size === "sm" ? "size-8" : "size-10")}
    >
      <Animated.View style={pop}>
        <Icon size={size === "sm" ? 18 : 22} color={active ? color : colors["fg-muted"]} fill={active ? color : "transparent"} />
      </Animated.View>
    </Pressable>
  );
}
