import { useState, type ReactNode } from "react";
import { Modal, Platform, Pressable, StyleSheet, View, useWindowDimensions, type ViewStyle } from "react-native";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { placeFocusMenu } from "@aresocial/shared/focus-menu";
import { cx } from "@/lib/cx";
import { useTheme } from "@/theme/theme-provider";
import { ToastViewport } from "./toast";

/** Where the held item is on the screen, from `measureInWindow`. */
export type FocusRect = { x: number; y: number; width: number; height: number };

/** Between the item and its menu, and between either and the screen's safe area. */
const GAP = 8;
const IOS_BLUR = 30;

/**
 * For the screen behind an open <FocusMenu>. Android blurs the screen's own
 * view (from Android 12; older ones only dim), since a blur in the menu's
 * window can't reach it. iPhones blur from the menu itself.
 */
export const focusBackdrop = (open: boolean): ViewStyle | undefined =>
  Platform.OS === "android" && open ? { filter: [{ blur: 8 }] } : undefined;

/**
 * The menu of something held down (#461), like the web's: `item`, a copy of
 * what was held, stays sharp in its place while the rest blurs, with the
 * <MenuItem>s above or below it. It closes on a tap outside and on Android's
 * back button. Close the keyboard before measuring the item.
 */
export function FocusMenu({
  open,
  onClose,
  label,
  rect,
  item,
  align,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** For screen readers. */
  label: string;
  rect: FocusRect | null;
  item: ReactNode;
  /** The side of the item the menu lines up with. */
  align: "left" | "right";
  children: ReactNode;
}) {
  const { scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const [menuHeight, setMenuHeight] = useState<number | null>(null);
  if (!rect) return null;

  const { itemTop, itemHeight, menuTop } = placeFocusMenu({
    item: { top: rect.y, height: rect.height },
    menuHeight: menuHeight ?? 0,
    gap: GAP,
    top: insets.top + GAP,
    bottom: screen.height - insets.bottom - GAP,
  });
  const side = align === "right" ? { right: Math.max(GAP, screen.width - rect.x - rect.width) } : { left: Math.max(GAP, rect.x) };

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View className="flex-1" accessibilityViewIsModal accessibilityLabel={label}>
        {Platform.OS === "ios" && <BlurView intensity={IOS_BLUR} tint={scheme} style={StyleSheet.absoluteFill} />}
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} className="absolute inset-0 bg-overlay" />
        {/* Rounded up, so its text wraps as it did. */}
        <View
          pointerEvents="none"
          className="absolute overflow-hidden"
          style={{ top: itemTop, left: rect.x, width: Math.ceil(rect.width), maxHeight: itemHeight }}
        >
          {item}
        </View>
        <View
          onLayout={(e) => setMenuHeight(e.nativeEvent.layout.height)}
          className={cx("absolute min-w-48 rounded-card border border-line bg-surface p-1.5", menuHeight === null && "opacity-0")}
          style={{ top: menuTop, ...side }}
        >
          {children}
        </View>
        {open && <ToastViewport />}
      </View>
    </Modal>
  );
}
