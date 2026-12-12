import { Stack } from "expo-router";
import { useTheme } from "@/theme/theme-provider";

/** Reading screens (#173): feed → post → community, with themed headers on the inner screens. */
export default function AppLayout() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.canvas },
        headerStyle: { backgroundColor: colors.canvas },
        headerTintColor: colors.fg,
        headerTitleStyle: { fontFamily: "Figtree_700Bold", fontSize: 16, color: colors.fg },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: "minimal",
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}
