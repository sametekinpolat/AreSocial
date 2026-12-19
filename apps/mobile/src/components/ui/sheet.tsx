import { useMemo, useRef, type ReactNode } from "react";
import { Animated, Modal, PanResponder, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "./text";

/** How far down, or how fast, a drag must go to close the sheet. */
const CLOSE_DISTANCE = 80;
const CLOSE_VELOCITY = 0.6;

/**
 * A panel that slides up from the bottom, like the web's mobile <Sheet>.
 * It closes on a tap outside, the Android back button, or a swipe down.
 * `header` replaces the title heading; the title then only labels the panel.
 */
export function Sheet({
  open,
  onClose,
  title,
  header,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  header?: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const drag = useRef(new Animated.Value(0)).current;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > CLOSE_DISTANCE || g.vy > CLOSE_VELOCITY) {
            closeRef.current();
            drag.setValue(0);
          } else {
            Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start();
          }
        },
        onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start(),
      }),
    [drag],
  );

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View className="flex-1 justify-end">
        <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} className="absolute inset-0 bg-overlay" />
        <Animated.View
          {...pan.panHandlers}
          accessibilityViewIsModal
          accessibilityLabel={header ? title : undefined}
          className="gap-4 rounded-t-sheet bg-surface px-5 pt-3"
          style={{ paddingBottom: insets.bottom + 20, transform: [{ translateY: drag }] }}
        >
          <View className="h-1.5 w-10 self-center rounded-chip bg-line-strong" />
          {header ?? (
            <Text variant="heading" accessibilityRole="header">
              {title}
            </Text>
          )}
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}
