import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardScrollView } from "@/components/ui";

/** A scrolling form under a stack header: keyboard-aware, bottom safe area only. */
export function FormScreen({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-canvas">
      <KeyboardScrollView>
        <View className="gap-5 px-5 pt-4" style={{ paddingBottom: insets.bottom + 24 }}>
          {children}
        </View>
      </KeyboardScrollView>
    </View>
  );
}
