import type { ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { cx } from "@/lib/cx";
import { KeyboardScrollView } from "./keyboard-scroll-view";

/** A full screen on the canvas colour: safe areas, keyboard-aware scrolling. */
export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={["top", "bottom"]}>
      <KeyboardScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View className={cx("flex-1 gap-6 px-5 py-6", className)}>{children}</View>
      </KeyboardScrollView>
    </SafeAreaView>
  );
}
