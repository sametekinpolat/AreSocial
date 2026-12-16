import { useEffect } from "react";
import { View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { Globe } from "lucide-react-native";
import { Button, EmptyState, Screen } from "@/components/ui";
import { isWebLink, openLink } from "@/lib/links";
import { useTheme } from "@/theme/theme-provider";

/**
 * A website link the app has no screen for (#272): it opens in the in-app
 * browser, then this screen steps back so the user lands where they were.
 */
export default function OpenLinkScreen() {
  const { url } = useLocalSearchParams<{ url?: string }>();
  const { colors } = useTheme();
  const valid = isWebLink(url);

  useEffect(() => {
    if (!valid) return;
    void openLink(url, colors).finally(() => (router.canGoBack() ? router.back() : router.replace("/")));
    // Opens once per link; the colours don't change it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, valid]);

  return (
    <Screen>
      <Stack.Screen options={{ title: "Opening link" }} />
      <View className="flex-1 justify-center">
        <EmptyState
          icon={Globe}
          title={valid ? "Opening the website…" : "That link can't be opened"}
          description={valid ? "This page opens in the browser." : "It isn't a web address."}
          action={<Button onPress={() => router.replace("/")}>Go home</Button>}
        />
      </View>
    </Screen>
  );
}
