import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Stack, router, usePathname, useSegments, type ErrorBoundaryProps } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { RotateCw, TriangleAlert } from "lucide-react-native";
import { Button, EmptyState, Text } from "@/components/ui";
import { useAnnounceOnIOS } from "@/lib/announce";
import { BUILD_LABEL } from "@/lib/config";
import { ThemeProvider, useTheme } from "@/theme/theme-provider";

/**
 * What shows instead of the app closing when something fails to draw (#442),
 * in the web's words (`error-view.tsx`, `global-error.tsx`). The root layout
 * sets both screens. The error's own text is never shown: it can hold content.
 */

const TITLE = "Something went wrong";

/** Home can't help from itself, or from screens the session must finish or leave first. */
function useCanGoHome() {
  const [group] = useSegments();
  const pathname = usePathname();
  return pathname !== "/" && (group === "(app)" || group === "(auth)");
}

function ErrorMessage({ description, onRetry, onGoHome }: { description: string; onRetry: () => void; onGoHome?: () => void }) {
  useAnnounceOnIOS(TITLE);
  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={["top", "bottom"]}>
      {/* Not <Screen>: its keyboard handling needs a provider that may be gone. */}
      <ScrollView contentContainerClassName="grow justify-center px-5 py-6">
        <View accessibilityLiveRegion="polite">
          <EmptyState
            icon={TriangleAlert}
            tone="danger"
            title={TITLE}
            description={description}
            action={
              <View className="items-center gap-3">
                <View className="flex-row flex-wrap justify-center gap-2">
                  <Button icon={RotateCw} onPress={onRetry}>
                    Try again
                  </Button>
                  {onGoHome && (
                    <Button variant="outline" onPress={onGoHome}>
                      Go home
                    </Button>
                  )}
                </View>
                <Text variant="small" className="text-center">
                  Installed: {BUILD_LABEL}
                </Text>
              </View>
            }
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** Replaces one screen that failed; the tab bar and the other screens keep working. */
export function ScreenError({ retry }: ErrorBoundaryProps) {
  const queryClient = useQueryClient();
  const canGoHome = useCanGoHome();

  function tryAgain() {
    // The saved data would fail the same way, so load it again. What another
    // screen still uses stays, also while its query is switched off, which
    // `type: "inactive"` would remove.
    queryClient.removeQueries({ predicate: (query) => query.getObserversCount() === 0 });
    void retry();
  }

  return (
    <>
      {/* A screen that failed at once hasn't set its title: the header would show the route's name. */}
      <Stack.Screen options={{ title: "" }} />
      <ErrorMessage
        description="We couldn't load this screen. Try again, and if it keeps happening, come back in a little while."
        onRetry={tryAgain}
        onGoHome={canGoHome ? () => router.dismissTo("/") : undefined}
      />
    </>
  );
}

/**
 * Replaces everything when the app's frame failed: a provider, the tab bar,
 * the sidebar or a header. The app's providers are gone here, so it brings
 * its own theme. Trying again builds them anew, with nothing loaded.
 */
export function AppError({ retry }: ErrorBoundaryProps) {
  function goHome() {
    // The navigators are gone too, so there is nothing to go back through, and
    // the router can't tell which screen was open: the button always shows.
    router.replace("/");
    void retry();
  }

  return (
    <ThemeProvider>
      <ThemedStatusBar />
      <ErrorMessage description="AreSocial couldn't load. Try again in a moment." onRetry={() => void retry()} onGoHome={goHome} />
    </ThemeProvider>
  );
}

function ThemedStatusBar() {
  const { scheme } = useTheme();
  return <StatusBar style={scheme === "dark" ? "light" : "dark"} />;
}
