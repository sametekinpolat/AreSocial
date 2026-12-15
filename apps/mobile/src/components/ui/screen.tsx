import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { cx } from "@/lib/cx";

/** A full screen on the canvas colour: safe areas, keyboard-aware scrolling. */
export function Screen({ children, scroll = true, className }: { children: ReactNode; scroll?: boolean; className?: string }) {
  const body = <View className={cx("flex-1 gap-6 px-5 py-6", className)}>{children}</View>;
  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
        {scroll ? (
          <ScrollView contentContainerClassName="grow" keyboardShouldPersistTaps="handled">
            {body}
          </ScrollView>
        ) : (
          body
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
