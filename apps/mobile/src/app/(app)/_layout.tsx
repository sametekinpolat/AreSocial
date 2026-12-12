import { Stack } from "expo-router";
import { useTheme } from "@/theme/theme-provider";

export default function AppLayout() {
  const { colors } = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }} />;
}
