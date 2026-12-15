import { Pressable, View } from "react-native";
import { useNavigation } from "expo-router";
import { X } from "lucide-react-native";
import { Text } from "@/components/ui";
import { useTheme } from "@/theme/theme-provider";

/**
 * Title and description at the top of auth screens, like the web's <AuthCard>
 * header. Opened over the feed (guests, #173), it has a close button that
 * goes back to where the person was.
 */
export function AuthHeader({ title, description }: { title: string; description?: string }) {
  const { colors } = useTheme();
  // The sign-in screens are one modal over the app; closing leaves all of it.
  const parent = useNavigation().getParent();
  const closable = parent?.canGoBack() ?? false;
  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <Text className="font-display text-xl text-tint-text" accessibilityElementsHidden importantForAccessibility="no">
          aresocial
        </Text>
        {closable && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={8}
            onPress={() => parent?.goBack()}
            className="-mr-2 size-10 items-center justify-center rounded-chip active:bg-surface-2"
          >
            <X size={22} color={colors["fg-muted"]} />
          </Pressable>
        )}
      </View>
      <Text variant="display" accessibilityRole="header">
        {title}
      </Text>
      {description && <Text variant="muted">{description}</Text>}
    </View>
  );
}
