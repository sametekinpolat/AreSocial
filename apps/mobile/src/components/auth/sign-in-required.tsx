import { useEffect } from "react";
import { View } from "react-native";
import { LogIn } from "lucide-react-native";
import { router, usePathname } from "expo-router";
import { Button, EmptyState, Screen } from "@/components/ui";
import { takeLinkTarget } from "@/lib/deep-links";

/**
 * Shown instead of a screen that needs an account (#272). Sign-in is a
 * modal over the app, so this screen stays underneath it and shows its
 * content once the user logs in: a link to /settings, say, ends on
 * Settings. Opened from a link, sign-in opens by itself.
 */
export function SignInRequired({
  title = "Log in to continue",
  description,
  bare = false,
}: {
  title?: string;
  description?: string;
  /** Inside a screen that has its own layout, like a tab. */
  bare?: boolean;
}) {
  const pathname = usePathname();
  useEffect(() => {
    if (takeLinkTarget(pathname)) router.push("/login");
  }, [pathname]);
  const prompt = (
    <EmptyState icon={LogIn} title={title} description={description} action={<Button onPress={() => router.push("/login")}>Log in</Button>} />
  );
  return bare ? (
    prompt
  ) : (
    <Screen>
      <View className="flex-1 justify-center">{prompt}</View>
    </Screen>
  );
}
