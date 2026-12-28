import { useEffect, useState } from "react";
import { Image } from "expo-image";
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;

/**
 * A full-screen photo you can pinch to zoom (up to 4×), double-tap to zoom in
 * or out, and drag while zoomed. Zooming out past 1× springs back. The
 * viewer turns off swiping between photos while one is zoomed.
 *
 * It loads no more than it needs (#431): `preview` until the photo is on
 * screen, then `source`, and `fullSize` once you zoom in. The one before stays
 * visible while the next loads.
 */
export function ZoomableImage({
  preview,
  source,
  fullSize,
  width,
  height,
  label,
  active,
  onZoomChange,
}: {
  /** A file that is likely loaded already. */
  preview: string;
  /** The file that looks sharp on this screen. */
  source: string;
  /** The largest file, shown without downscaling. `null` keeps `source`. */
  fullSize: string | null;
  width: number;
  height: number;
  label: string;
  /** The photo on screen; others reset to 1× when you swipe away. */
  active: boolean;
  onZoomChange: (zoomed: boolean) => void;
}) {
  const scale = useSharedValue(1);
  const startScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const [zoomed, setZoomed] = useState(false);
  const [seen, setSeen] = useState(active);
  const [detailed, setDetailed] = useState(false);
  if (active && !seen) setSeen(true);

  const report = (value: boolean) => {
    setZoomed(value);
    if (value) setDetailed(true);
    onZoomChange(value);
  };

  // Keeps the photo covering the screen: it can move only as far as it overflows.
  const clamp = (value: number, s: number, size: number) => {
    "worklet";
    const max = (size * (s - 1)) / 2;
    return Math.min(max, Math.max(-max, value));
  };

  const settle = () => {
    "worklet";
    if (scale.value <= 1.01) {
      scale.value = withTiming(1);
      x.value = withTiming(0);
      y.value = withTiming(0);
      startScale.value = 1;
      startX.value = 0;
      startY.value = 0;
      scheduleOnRN(report, false);
    } else {
      startScale.value = scale.value;
      startX.value = x.value;
      startY.value = y.value;
      scheduleOnRN(report, true);
    }
  };

  const pinch = usePinchGesture({
    onUpdate: (e) => {
      "worklet";
      const next = Math.min(MAX_SCALE, Math.max(0.8, startScale.value * e.scale));
      // Keep the point between the fingers under the fingers.
      const fx = e.focalX - width / 2;
      const fy = e.focalY - height / 2;
      const ratio = next / startScale.value;
      scale.value = next;
      x.value = clamp(fx - (fx - startX.value) * ratio, Math.max(1, next), width);
      y.value = clamp(fy - (fy - startY.value) * ratio, Math.max(1, next), height);
    },
    onDeactivate: () => {
      "worklet";
      settle();
    },
  });

  const pan = usePanGesture({
    enabled: zoomed,
    onUpdate: (e) => {
      "worklet";
      x.value = clamp(startX.value + e.translationX, scale.value, width);
      y.value = clamp(startY.value + e.translationY, scale.value, height);
    },
    onDeactivate: () => {
      "worklet";
      settle();
    },
  });

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    testID: "photo-zoom-double-tap",
    onActivate: (e) => {
      "worklet";
      if (scale.value > 1.01) {
        scale.value = withTiming(1);
        x.value = withTiming(0);
        y.value = withTiming(0);
        startScale.value = 1;
        startX.value = 0;
        startY.value = 0;
        scheduleOnRN(report, false);
        return;
      }
      const tx = clamp((e.x - width / 2) * (1 - DOUBLE_TAP_SCALE), DOUBLE_TAP_SCALE, width);
      const ty = clamp((e.y - height / 2) * (1 - DOUBLE_TAP_SCALE), DOUBLE_TAP_SCALE, height);
      scale.value = withTiming(DOUBLE_TAP_SCALE);
      x.value = withTiming(tx);
      y.value = withTiming(ty);
      startScale.value = DOUBLE_TAP_SCALE;
      startX.value = tx;
      startY.value = ty;
      scheduleOnRN(report, true);
    },
  });

  const gesture = useSimultaneousGestures(pinch, pan, doubleTap);

  useEffect(() => {
    if (active) return;
    scale.value = 1;
    x.value = 0;
    y.value = 0;
    startScale.value = 1;
    startX.value = 0;
    startY.value = 0;
  }, [active, scale, x, y, startScale, startX, startY]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }));

  const showFullSize = detailed && fullSize !== null;

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[{ width, height }, style]}>
        <Image
          source={showFullSize ? fullSize : seen ? source : preview}
          placeholder={preview}
          placeholderContentFit="contain"
          // Keeps every pixel for zooming; otherwise it's decoded at the screen's size.
          allowDownscaling={!showFullSize}
          accessibilityLabel={label}
          accessibilityHint="Pinch or double tap to zoom"
          contentFit="contain"
          style={{ width, height }}
        />
      </Animated.View>
    </GestureDetector>
  );
}
