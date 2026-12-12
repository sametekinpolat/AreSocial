import { Stack } from "expo-router";
import { useTheme } from "@/theme/theme-provider";

export const unstable_settings = { initialRouteName: "onboarding" };

export default function OnboardingLayout() {
  const { colors } = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }} />;
}
