import { View } from "react-native";
import { LEGAL_PAGES } from "@aresocial/shared/legal";
import { Text } from "@/components/ui";
import { openLink, siteUrl } from "@/lib/links";
import { useTheme } from "@/theme/theme-provider";

/**
 * About, FAQ, Terms and Privacy (#307), opened in the in-app browser so
 * there is one copy of each text: the web's.
 */
export function LegalLinks() {
  const { colors } = useTheme();
  return (
    <View className="flex-row flex-wrap justify-center gap-x-4 gap-y-1">
      {LEGAL_PAGES.map((page) => (
        <Text
          key={page.slug}
          variant="small"
          accessibilityRole="link"
          onPress={() => void openLink(siteUrl(page.path), colors)}
        >
          {page.label}
        </Text>
      ))}
    </View>
  );
}
