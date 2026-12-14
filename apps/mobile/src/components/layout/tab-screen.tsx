import type { ReactNode } from "react";
import { ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TopBar } from "./top-bar";

/** A main screen: the top bar over scrolling content, above the tab bar. */
export function TabScreen({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-canvas">
      <TopBar />
      <ScrollView contentContainerClassName="grow gap-4 px-4 py-6">{children}</ScrollView>
    </SafeAreaView>
  );
}
