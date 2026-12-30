import { Platform, Pressable } from "react-native";
import { router, Stack } from "expo-router";
import { useNavigationState } from "expo-router/react-navigation";
import { X } from "lucide-react-native";
import { SignInRequired } from "@/components/auth/sign-in-required";
import { Alerts } from "@/components/notifications/alerts";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";

/**
 * Alerts over a chat, a post, a profile or the composer (#716): a tapped push
 * opens it here instead of in the tabs, so Back returns to that screen. The
 * bar has no title, because the list has its own heading.
 */
export default function AlertsScreen() {
  const { status } = useSession();
  const { colors } = useTheme();
  // An iPhone shows a screen above the composer as a sheet, without a Back button.
  const overComposer = useNavigationState((state) => state.routes.some(({ name }) => name === "compose"));
  const isSheet = Platform.OS === "ios" && overComposer;

  return (
    <>
      <Stack.Screen
        options={{
          title: "",
          headerLeft: isSheet
            ? () => (
                <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={6} className="size-9 items-center justify-center">
                  <X size={24} color={colors.fg} />
                </Pressable>
              )
            : undefined,
        }}
      />
      {status === "signed-in" ? <Alerts /> : <SignInRequired title="Log in to see your notifications" />}
    </>
  );
}
