import "../../global.css";
import { useEffect, useState } from "react";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  useFonts,
  Figtree_400Regular,
  Figtree_400Regular_Italic,
  Figtree_500Medium,
  Figtree_500Medium_Italic,
  Figtree_600SemiBold,
  Figtree_600SemiBold_Italic,
  Figtree_700Bold,
  Figtree_700Bold_Italic,
} from "@expo-google-fonts/figtree";
import { BricolageGrotesque_600SemiBold, BricolageGrotesque_700Bold } from "@expo-google-fonts/bricolage-grotesque";
import { GeistMono_400Regular } from "@expo-google-fonts/geist-mono";
import { ToastProvider } from "@/components/ui";
import { AppError, ScreenError } from "@/components/layout/error-screen";
import { useAppFocus } from "@/hooks/use-app-focus";
import { useAppUpdateCheck } from "@/hooks/use-app-update";
import { useAppUpdate } from "@/lib/app-update";
import { createQueryClient } from "@/lib/query-client";
import { screenAccess } from "@/lib/routing";
import { CommentDraftsProvider } from "@/providers/comment-drafts";
import { RealtimeProvider } from "@/providers/realtime";
import { SessionProvider, useSession } from "@/providers/session";
import { ThemeProvider, useTheme } from "@/theme/theme-provider";

void SplashScreen.preventAutoHideAsync();

/**
 * A drawing error stays in its own screen, in nested layouts too (#442).
 * Expo Router doesn't type this setting; tests/error-screen.test.tsx guards its name.
 */
export const unstable_settings = { screenErrorBoundary: ScreenError };

/** For errors outside a screen, such as the tab bar or a provider. */
export { AppError as ErrorBoundary };

/**
 * Providers, then the screens the session allows:
 * - (app): reading, for guests and signed-in accounts alike (#173);
 * - (auth): sign-in and registration, a modal over the app while signed out,
 *   so logging in returns to the screen underneath;
 * - (onboarding): replaces everything until a signed-in account finishes it;
 * - offline: a saved session that can't be checked or read yet;
 * - update: replaces everything, also while the session loads, when this build
 *   is too old (#432). It waits while something unsent is on screen.
 */
export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
    Figtree_400Regular_Italic,
    Figtree_500Medium_Italic,
    Figtree_600SemiBold_Italic,
    Figtree_700Bold_Italic,
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    GeistMono_400Regular,
  });
  const [queryClient] = useState(createQueryClient);
  useAppFocus();

  // Without a font, text uses the phone's own (#373).
  if (!fontsLoaded && !fontError) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <SafeAreaProvider>
          <QueryClientProvider client={queryClient}>
            <ThemeProvider>
              <SessionProvider>
                {/* One live connection for unread counts and messages (#341). */}
                <RealtimeProvider>
                  <ToastProvider>
                    <CommentDraftsProvider>
                      <RootNavigator />
                    </CommentDraftsProvider>
                  </ToastProvider>
                </RealtimeProvider>
              </SessionProvider>
            </ThemeProvider>
          </QueryClientProvider>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { status, onboarding, deletion } = useSession();
  const { scheme, colors } = useTheme();
  useAppUpdateCheck();
  const update = useAppUpdate();
  const tooOld = update.status === "update-required" && !update.held;
  const access = screenAccess(status, onboarding, deletion, tooOld);
  const ready = tooOld || status !== "loading";

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  return (
    <>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
        <Stack.Protected guard={access.app}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={access.auth}>
          <Stack.Screen name="(auth)" options={{ presentation: "modal" }} />
        </Stack.Protected>
        <Stack.Protected guard={access.onboarding}>
          <Stack.Screen name="(onboarding)" />
        </Stack.Protected>
        <Stack.Protected guard={access.deletion}>
          <Stack.Screen name="account-deletion" />
        </Stack.Protected>
        <Stack.Protected guard={access.offline}>
          <Stack.Screen name="offline" />
        </Stack.Protected>
        <Stack.Protected guard={access.update}>
          <Stack.Screen name="update" />
        </Stack.Protected>
        <Stack.Protected guard={__DEV__}>
          <Stack.Screen name="styleguide" options={{ headerShown: true, title: "Styleguide", presentation: "modal" }} />
          <Stack.Screen name="editor-spike" options={{ headerShown: true, title: "Editor test" }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}
