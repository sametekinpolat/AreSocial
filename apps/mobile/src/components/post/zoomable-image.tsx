import { useEffect, useState } from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withDecay, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { DOUBLE_TAP_DISTANCE } from "./double-tap-upvote";

const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;
/** How much of a pinch past the smallest or largest size still shows, before it springs back. */
const STRETCH = 0.3;
/** How far down, or how fast, a swipe must go to close the viewer. The distance is the kit Sheet's. */
const CLOSE_DISTANCE = 80;
const CLOSE_SPEED = 800;
/** A finger moves this far before we know which way it is going. */
const DIRECTION_DISTANCE = 12;

/** The size while pinching: past the limits it follows the fingers only partly. */
function stretched(scale: number) {
  "worklet";
  if (scale < 1) return 1 - (1 - scale) * STRETCH;
  if (scale > MAX_SCALE) return MAX_SCALE + (scale - MAX_SCALE) * STRETCH;
  return scale;
}

/**
 * A full-screen photo you can pinch to zoom (up to 4×), double-tap to zoom in
 * or out, and drag while zoomed. Pinching past the limits springs back, and a
 * drag glides to a stop at the photo's own edges. The viewer turns off swiping
 * between photos while one is zoomed. At 1×, a swipe down closes the viewer
 * (#668): the photo follows the finger through `drag`.
 *
 * It loads no more than it needs (#431): `preview` until the photo is on
 * screen, then `source`, and `fullSize` once you zoom in. The one before stays
 * visible while the next loads.
 */
export function ZoomableImage({
  preview,
  source,
  fullSize,
  photoRatio,
  width,
  height,
  label,
  active,
  drag,
  onZoomChange,
  onClose,
}: {
  /** A file that is likely loaded already. */
  preview: string;
  /** The file that looks sharp on this screen. */
  source: string;
  /** The largest file, shown without downscaling. `null` keeps `source`. */
  fullSize: string | null;
  /** The photo's width divided by its height; `null` when it isn't known. */
  photoRatio: number | null;
  width: number;
  height: number;
  label: string;
  /** The photo on screen; others reset to 1× when you swipe away. */
  active: boolean;
  /** How far down the photo is pulled to close the viewer. */
  drag: SharedValue<number>;
  /** Also `true` as soon as a second finger lands, so a pinch can't swipe to another photo. */
  onZoomChange: (zoomed: boolean) => void;
  onClose: () => void;
}) {
  const scale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  // The pinch so far: the fingers' last middle point and count, and the size it started from.
  const fingers = useSharedValue(0);
  const secondFinger = useSharedValue(false);
  const focalX = useSharedValue(0);
  const focalY = useSharedValue(0);
  const pinchBase = useSharedValue(1);
  const [zoomed, setZoomed] = useState(false);
  const [seen, setSeen] = useState(active);
  const [detailed, setDetailed] = useState(false);
  if (active && !seen) setSeen(true);

  const report = (value: boolean) => {
    setZoomed(value);
    if (value) setDetailed(true);
    onZoomChange(value);
  };

  // The photo's own size on the screen at 1×, without the empty space around it.
  const drawnWidth = photoRatio ? Math.min(width, height * photoRatio) : width;
  const drawnHeight = photoRatio ? Math.min(height, width / photoRatio) : height;

  // The photo can move only as far as it overflows the screen, so its edges never come inside.
  const reach = (drawn: number, size: number, s: number) => {
    "worklet";
    return Math.max(0, (drawn * s - size) / 2);
  };
  const clamp = (value: number, max: number) => {
    "worklet";
    return Math.min(max, Math.max(-max, value));
  };

  const zoomTo = (s: number, toX: number, toY: number) => {
    "worklet";
    scale.set(withTiming(s));
    x.set(withTiming(clamp(toX, reach(drawnWidth, width, s))));
    y.set(withTiming(clamp(toY, reach(drawnHeight, height, s))));
    scheduleOnRN(report, s > 1);
  };

  const pinch = usePinchGesture({
    testID: "photo-pinch",
    onTouchesDown: (e) => {
      "worklet";
      if (e.numberOfTouches < 2) return;
      secondFinger.set(true);
      scheduleOnRN(onZoomChange, true);
    },
    onUpdate: (e) => {
      "worklet";
      const fx = e.focalX - width / 2;
      const fy = e.focalY - height / 2;
      if (e.numberOfPointers !== fingers.get()) {
        // A finger landed or lifted, which moves the middle point: carry on from here instead of jumping there.
        fingers.set(e.numberOfPointers);
        pinchBase.set(scale.get() / e.scale);
      } else if (e.numberOfPointers > 1) {
        const next = stretched(pinchBase.get() * e.scale);
        // Keep the point between the fingers under the fingers, wherever they move.
        const ratio = next / scale.get();
        x.set(fx - (focalX.get() - x.get()) * ratio);
        y.set(fy - (focalY.get() - y.get()) * ratio);
        scale.set(next);
      }
      focalX.set(fx);
      focalY.set(fy);
    },
    onFinalize: () => {
      "worklet";
      const pinched = fingers.get() > 0;
      // Two fingers that never pinched: allow swiping again.
      if (secondFinger.get() && !pinched) scheduleOnRN(onZoomChange, zoomed);
      secondFinger.set(false);
      fingers.set(0);
      if (!pinched) return;
      const end = Math.min(MAX_SCALE, scale.get());
      if (end <= 1.01) zoomTo(1, 0, 0);
      else {
        // Coming back from past the limit, keep the point between the fingers in place.
        const ratio = end / scale.get();
        zoomTo(end, focalX.get() - (focalX.get() - x.get()) * ratio, focalY.get() - (focalY.get() - y.get()) * ratio);
      }
    },
  });

  const pan = usePanGesture({
    testID: "photo-pan",
    enabled: zoomed,
    onUpdate: (e) => {
      "worklet";
      // The pinch moves the photo itself while two fingers are down.
      if (fingers.get() > 0 || e.numberOfPointers !== 1) return;
      x.set(clamp(x.get() + e.changeX, reach(drawnWidth, width, scale.get())));
      y.set(clamp(y.get() + e.changeY, reach(drawnHeight, height, scale.get())));
    },
    onDeactivate: (e) => {
      "worklet";
      if (fingers.get() > 0 || e.canceled) return;
      const maxX = reach(drawnWidth, width, scale.get());
      const maxY = reach(drawnHeight, height, scale.get());
      // A pinch may still be springing back inside the edges.
      if (Math.abs(x.get()) > maxX || Math.abs(y.get()) > maxY) return;
      x.set(withDecay({ velocity: e.velocityX, clamp: [-maxX, maxX] }));
      y.set(withDecay({ velocity: e.velocityY, clamp: [-maxY, maxY] }));
    },
  });

  const swipeDown = usePanGesture({
    testID: "photo-swipe-down",
    enabled: active && !zoomed,
    maxPointers: 1,
    activeOffsetY: DIRECTION_DISTANCE,
    failOffsetY: -DIRECTION_DISTANCE,
    failOffsetX: [-DIRECTION_DISTANCE, DIRECTION_DISTANCE],
    onUpdate: (e) => {
      "worklet";
      if (fingers.get() === 0) drag.set(Math.max(0, e.translationY));
    },
    onDeactivate: (e) => {
      "worklet";
      const far = e.translationY > CLOSE_DISTANCE;
      const fast = e.velocityY > CLOSE_SPEED && e.translationY > DIRECTION_DISTANCE;
      if (!e.canceled && fingers.get() === 0 && (far || fast)) scheduleOnRN(onClose);
      else drag.set(withTiming(0));
    },
  });

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    maxDistance: DOUBLE_TAP_DISTANCE,
    testID: "photo-zoom-double-tap",
    onActivate: (e) => {
      "worklet";
      if (scale.get() > 1.01) zoomTo(1, 0, 0);
      else zoomTo(DOUBLE_TAP_SCALE, (e.x - width / 2) * (1 - DOUBLE_TAP_SCALE), (e.y - height / 2) * (1 - DOUBLE_TAP_SCALE));
    },
  });

  const gesture = useSimultaneousGestures(pinch, pan, swipeDown, doubleTap);

  useEffect(() => {
    if (active) return;
    scale.set(1);
    x.set(0);
    y.set(0);
  }, [active, scale, x, y]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() + (active ? drag.get() : 0) }, { scale: scale.get() }],
  }));

  const showFullSize = detailed && fullSize !== null;

  return (
    <GestureDetector gesture={gesture}>
      {/* The fingers are measured on this view, which never moves: measured on the photo itself, they would shake it. */}
      <View style={{ width, height }} collapsable={false}>
        <Animated.View testID={active ? "photo-zoom" : undefined} style={[{ width, height }, style]}>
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
      </View>
    </GestureDetector>
  );
}
