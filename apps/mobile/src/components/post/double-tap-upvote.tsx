import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { View, type GestureResponderEvent, type ViewProps } from "react-native";
import { GestureDetector, useTapGesture } from "react-native-gesture-handler";
import { ArrowBigUp } from "lucide-react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import { useTheme } from "@/theme/theme-provider";
import { tapFeedback } from "./vote-control";

/** How long a single tap waits for a second one (#109). */
export const DOUBLE_TAP_MS = 200;
/** A finger that moves further than this is scrolling, not tapping (#668). */
const TAP_DISTANCE = 10;
/** The same for a double-tap, whose second tap never lands exactly on the first. */
export const DOUBLE_TAP_DISTANCE = 40;
const BURST_SIZE = 72;
const BURST_MS = 650;

type Burst = { x: number; y: number; key: number };

/**
 * Double-tap to upvote (#109), like Instagram's double-tap to like. An up
 * arrow bursts where you tapped (not with reduced motion) and the phone gives
 * a light tap. `onUpvote` should only ever add an upvote: `upvote` from
 * `useVotePost` / `useVoteComment`.
 *
 * For something that also opens on a single tap, use `useDoubleTapPress`.
 * The vote buttons stay the accessible way to vote, so this isn't announced.
 */
export function DoubleTapUpvote({
  onUpvote,
  testID = "double-tap-upvote",
  children,
  ...view
}: Omit<ViewProps, "testID"> & {
  onUpvote: () => void;
  /** The double-tap gesture's test id. */
  testID?: string;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const [burst, setBurst] = useState<Burst | null>(null);

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    maxDelay: DOUBLE_TAP_MS,
    maxDistance: DOUBLE_TAP_DISTANCE,
    runOnJS: true,
    testID,
    onActivate: (e) => {
      tapFeedback();
      if (!reduced) setBurst((b) => ({ x: e.x, y: e.y, key: (b?.key ?? 0) + 1 }));
      onUpvote();
    },
  });

  useEffect(() => {
    if (!burst) return;
    const timer = setTimeout(() => setBurst(null), BURST_MS);
    return () => clearTimeout(timer);
  }, [burst]);

  return (
    <GestureDetector gesture={doubleTap}>
      <View
        {...view}
        // Takes the touch, so a card around it doesn't open on the first tap.
        // Links inside still open: the deepest touchable wins.
        onStartShouldSetResponder={() => true}
      >
        {children}
        {burst && <UpvoteBurst key={burst.key} x={burst.x} y={burst.y} />}
      </View>
    </GestureDetector>
  );
}

/**
 * Double-tap to upvote for a whole Pressable, such as a post card or a photo (#109).
 * Give the Pressable `ref`, `onPressIn` and `onPress`, and render `burst`
 * inside it. Buttons, names and links inside take their own touches first,
 * so tapping them never counts.
 *
 * A second press that starts within `DOUBLE_TAP_MS` of the first one's
 * release is a double-tap. With `onSingle`, a single tap waits that long
 * for it, then runs. Scrolling the list, or stopping it with a tap, takes the
 * touch away from the Pressable, so neither counts; nor does any other finger
 * that moved (#668).
 */
export function useDoubleTapPress({ onDouble, onSingle }: { onDouble: () => void; onSingle?: () => void }) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const lastRelease = useRef(0);
  const isSecond = useRef(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const reduced = useReducedMotion();
  const [burst, setBurst] = useState<Burst | null>(null);

  useEffect(() => () => clearTimeout(pending.current), []);
  useEffect(() => {
    if (!burst) return;
    const timer = setTimeout(() => setBurst(null), BURST_MS);
    return () => clearTimeout(timer);
  }, [burst]);

  const onPressIn = (e: GestureResponderEvent) => {
    start.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
    isSecond.current = Date.now() - lastRelease.current <= DOUBLE_TAP_MS;
    if (isSecond.current) clearTimeout(pending.current);
  };

  const onPress = (e: GestureResponderEvent) => {
    const from = start.current;
    start.current = null;
    if (from && Math.hypot(e.nativeEvent.pageX - from.x, e.nativeEvent.pageY - from.y) > TAP_DISTANCE) return;
    if (!isSecond.current) {
      lastRelease.current = Date.now();
      if (onSingle) pending.current = setTimeout(onSingle, DOUBLE_TAP_MS);
      return;
    }
    isSecond.current = false;
    lastRelease.current = 0;
    tapFeedback();
    const { pageX, pageY } = e.nativeEvent;
    if (!reduced) {
      ref.current?.measureInWindow((x, y) => setBurst((b) => ({ x: pageX - x, y: pageY - y, key: (b?.key ?? 0) + 1 })));
    }
    onDouble();
  };

  return { ref, onPressIn, onPress, burst: burst && <UpvoteBurst key={burst.key} x={burst.x} y={burst.y} /> };
}

/** The up arrow that pops, rises and fades where the user double-tapped. */
function UpvoteBurst({ x, y }: { x: number; y: number }) {
  const { colors } = useTheme();
  const scale = useSharedValue(0.4);
  const opacity = useSharedValue(0);
  const rise = useSharedValue(0);

  useEffect(() => {
    scale.set(withSequence(withTiming(1.2, { duration: 160 }), withTiming(1, { duration: 120 })));
    opacity.set(withSequence(withTiming(1, { duration: 100 }), withTiming(1, { duration: 300 }), withTiming(0, { duration: 220 })));
    rise.set(withTiming(-28, { duration: BURST_MS - 30 }));
  }, [scale, opacity, rise]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: rise.value }, { scale: scale.value }],
  }));

  return (
    <Animated.View
      testID="upvote-burst"
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[{ position: "absolute", left: x - BURST_SIZE / 2, top: y - BURST_SIZE / 2 }, style]}
    >
      <ArrowBigUp size={BURST_SIZE} color={colors.up} fill={colors.up} strokeWidth={1.5} />
    </Animated.View>
  );
}
