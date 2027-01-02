import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, Modal, PanResponder, Platform, Pressable, View } from "react-native";
import { KeyboardController } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardScrollView } from "./keyboard-scroll-view";
import { Text } from "./text";
import { ToastViewport } from "./toast";

/** How far down, or how fast, a drag must go to close the sheet. */
const CLOSE_DISTANCE = 80;
const CLOSE_VELOCITY = 0.6;
/** What stays free above the tallest sheet, below the status bar. */
const TOP_GAP = 16;

/**
 * A panel that slides up from the bottom, like the web's mobile <Sheet>.
 * It closes on a tap outside, the Android back button, or a swipe down. While
 * the keyboard is open, the first tap outside only closes the keyboard.
 * `header` replaces the title heading; the title then only labels the panel.
 *
 * The handle and title stay in place and the content scrolls when it doesn't
 * fit, which it also does to stay above the keyboard (#365). A swipe on
 * content that scrolls never closes the sheet; one on the title always can.
 * `scroll={false}` is for content without fields that brings its own list.
 *
 * `onClosed` runs once it is really gone. An iPhone can refuse to open anything
 * before that, so what a choice in it opens goes through `useSheetFollowUp` (#491).
 */
export function Sheet({
  open,
  onClose,
  onClosed,
  title,
  header,
  scroll = true,
  children,
}: {
  open: boolean;
  onClose: () => void;
  onClosed?: () => void;
  title: string;
  header?: ReactNode;
  scroll?: boolean;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const [drag] = useState(() => new Animated.Value(0));
  const viewHeight = useRef(0);
  const contentHeight = useRef(0);
  const [fits, setFits] = useState(true);
  // Heights are rounded to the screen's pixels, so equal ones can differ slightly.
  const measure = () => setFits(contentHeight.current <= viewHeight.current + 1);

  // Android never calls `onDismiss`; there the window goes at once.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (Platform.OS !== "ios" && wasOpen.current && !open) onClosed?.();
    wasOpen.current = open;
  }, [open, onClosed]);

  const [titlePan, contentPan] = useMemo(() => {
    const springBack = () => Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start();
    const swipe = (allowed: boolean) =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx) && allowed,
        onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > CLOSE_DISTANCE || g.vy > CLOSE_VELOCITY) {
            onClose();
            drag.setValue(0);
          } else {
            springBack();
          }
        },
        onPanResponderTerminate: springBack,
      });
    return [swipe(true), swipe(scroll && fits)];
  }, [drag, onClose, scroll, fits]);

  const body = (
    <View className="shrink gap-4 px-5" style={{ paddingBottom: insets.bottom + 20 }}>
      {children}
    </View>
  );

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} onDismiss={onClosed} statusBarTranslucent>
      <View className="flex-1 justify-end" style={{ paddingTop: insets.top + TOP_GAP }}>
        <Pressable
          accessibilityLabel="Close"
          accessibilityRole="button"
          onPress={() => (KeyboardController.isVisible() ? void KeyboardController.dismiss() : onClose())}
          className="absolute inset-0 bg-overlay"
        />
        <Animated.View
          {...contentPan.panHandlers}
          accessibilityViewIsModal
          accessibilityLabel={header ? title : undefined}
          className="shrink rounded-t-sheet bg-surface"
          style={{ transform: [{ translateY: drag }] }}
        >
          <View {...titlePan.panHandlers} className="gap-4 px-5 pb-4 pt-3">
            <View className="h-1.5 w-10 self-center rounded-chip bg-line-strong" />
            {header ?? (
              <Text variant="heading" accessibilityRole="header">
                {title}
              </Text>
            )}
          </View>
          {scroll ? (
            // "layout" makes the panel itself grow by the keyboard's height until it's full, then scroll.
            <KeyboardScrollView
              mode="layout"
              alwaysBounceVertical={false}
              onLayout={(e) => {
                viewHeight.current = e.nativeEvent.layout.height;
                measure();
              }}
              onContentSizeChange={(_, height) => {
                contentHeight.current = height;
                measure();
              }}
            >
              {body}
            </KeyboardScrollView>
          ) : (
            body
          )}
        </Animated.View>
        {open && <ToastViewport />}
      </View>
    </Modal>
  );
}

/**
 * For a sheet whose rows open something else: another sheet, the photo picker,
 * the share sheet (#491). `choose(action)` is a row's `onPress`: it closes the
 * sheet, and the action runs once that is gone. Give `onClosed` to the <Sheet>.
 * The action is dropped when the component goes away first, or when a list
 * reuses it for another `item`.
 */
export function useSheetFollowUp(open: boolean, close: () => void, item?: string) {
  const next = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (open) next.current = null;
  }, [open]);
  useEffect(
    () => () => {
      next.current = null;
    },
    [item]
  );
  return {
    choose: (action: () => void) => () => {
      next.current = action;
      close();
    },
    onClosed: () => {
      const action = next.current;
      next.current = null;
      action?.();
    },
  };
}
