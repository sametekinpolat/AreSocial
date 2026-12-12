import { View } from "react-native";
import { Text } from "@/components/ui";

/** Title and description at the top of auth screens, like the web's <AuthCard> header. */
export function AuthHeader({ title, description }: { title: string; description?: string }) {
  return (
    <View className="gap-2">
      <Text className="font-display text-xl text-tint-text" accessibilityElementsHidden importantForAccessibility="no">
        aresocial
      </Text>
      <Text variant="display" accessibilityRole="header">
        {title}
      </Text>
      {description && <Text variant="muted">{description}</Text>}
    </View>
  );
}
