import { Tabs } from "expo-router/tabs";
import { TabBar } from "@/components/layout/tab-bar";
import { NAV_ITEMS } from "@/components/layout/nav-items";
import { useTheme } from "@/theme/theme-provider";

/** The main screens behind the bottom tab bar, in the web's order. */
export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.canvas },
      }}
    >
      {NAV_ITEMS.map(({ tab, label }) => (
        <Tabs.Screen key={tab} name={tab} options={{ title: label }} />
      ))}
    </Tabs>
  );
}
