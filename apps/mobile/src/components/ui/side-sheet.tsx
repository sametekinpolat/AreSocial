import { useEffect, useState, type ReactNode } from "react";
import { Modal, Pressable, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ToastViewport } from "./toast";

const DURATION = 260;

/**
 * A panel that slides in from the left over a dimmed page, like the web's
 * `<Sheet side="left">` (82% of the width, 320 at most). Tapping outside or
 * the back button closes it.
 */
export function SideSheet({
  open,
  onClose,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** Read out for the panel, e.g. "Menu". */
  label: string;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { width: screen } = useWindowDimensions();
  const width = Math.min(Math.round(screen * 0.82), 320);
  const reduceMotion = useReducedMotion();
  // Stay mounted while the panel slides out.
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  const progress = useSharedValue(0);

  useEffect(() => {
    const duration = reduceMotion ? 0 : DURATION;
    if (open) {
      progress.set(withTiming(1, { duration }));
    } else {
      progress.set(
        withTiming(0, { duration }, (finished) => {
          if (finished) scheduleOnRN(setMounted, false);
        }),
      );
    }
  }, [open, progress, reduceMotion]);

  const panel = useAnimatedStyle(() => ({
    transform: [{ translateX: (progress.get() - 1) * width }],
  }));
  const scrim = useAnimatedStyle(() => ({ opacity: progress.get() }));

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View className="flex-1 flex-row">
        <Animated.View style={scrim} className="absolute inset-0 bg-overlay">
          <Pressable accessibilityLabel="Close menu" accessibilityRole="button" onPress={onClose} className="flex-1" />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          accessibilityLabel={label}
          style={[panel, { width, paddingTop: insets.top, paddingBottom: insets.bottom }]}
          className="h-full rounded-r-sheet border-r border-line bg-surface"
        >
          {children}
        </Animated.View>
        {open && <ToastViewport />}
      </View>
    </Modal>
  );
}
