import type { ReactNode } from "react";
import { Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "./text";

/** A panel that slides up from the bottom, like the web's mobile <Sheet>. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View className="flex-1 justify-end">
        <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} className="absolute inset-0 bg-overlay" />
        <View className="gap-4 rounded-t-sheet bg-surface px-5 pt-3" style={{ paddingBottom: insets.bottom + 20 }}>
          <View className="h-1.5 w-10 self-center rounded-chip bg-line-strong" />
          <Text variant="heading" accessibilityRole="header">
            {title}
          </Text>
          {children}
        </View>
      </View>
    </Modal>
  );
}
