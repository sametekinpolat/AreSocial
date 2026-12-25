import type { ReactNode } from "react";
import { ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { usePullRefresh } from "@/hooks/use-pull-refresh";
import { TopBar } from "./top-bar";

/** A main screen: the top bar over scrolling content, above the tab bar. With `onRefresh` it can be pulled down to reload. */
export function TabScreen({ children, onRefresh }: { children: ReactNode; onRefresh?: () => Promise<unknown> }) {
  const refreshControl = usePullRefresh(async () => onRefresh?.());
  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-canvas">
      <TopBar />
      <ScrollView contentContainerClassName="grow gap-4 px-4 py-6" refreshControl={onRefresh && refreshControl}>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
