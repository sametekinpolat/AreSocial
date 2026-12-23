import { Stack } from "expo-router";
import { AppShell } from "@/components/layout/app-shell";
import { usePushSetup } from "@/hooks/use-push";
import { useTheme } from "@/theme/theme-provider";

/**
 * The app (#173): the main screens behind the bottom tab bar, with posts and
 * communities pushed over them under themed headers. <AppShell> holds the
 * sidebar, as on the web.
 */
export default function AppLayout() {
  const { colors } = useTheme();
  // Push notifications (#273): token, taps and the icon badge.
  usePushSetup();
  return (
    <AppShell>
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
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        {/* The composer (#180) has its own Close · New post · Post bar. */}
        <Stack.Screen name="compose" options={{ headerShown: false, presentation: "fullScreenModal", animation: "slide_from_bottom" }} />
      </Stack>
    </AppShell>
  );
}
