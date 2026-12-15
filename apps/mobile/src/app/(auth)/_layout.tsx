import { Stack } from "expo-router";
import { useTheme } from "@/theme/theme-provider";

/** Sign-in comes first, so "Already have an account?" can go back to it. */
export const unstable_settings = { initialRouteName: "login" };

export default function AuthLayout() {
  const { colors } = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }} />;
}
