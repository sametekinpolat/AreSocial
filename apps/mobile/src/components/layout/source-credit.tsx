import { View } from "react-native";
import { SOURCE_CREDIT } from "@aresocial/shared/legal";
import { Text } from "@/components/ui";
import { openLink } from "@/lib/links";
import { useTheme } from "@/theme/theme-provider";

/** The copyright and licence notice, with links to the source and the licence, as on the web. */
export function SourceCredit() {
  const { colors } = useTheme();
  return (
    <View className="gap-1">
      <Text variant="small" className="text-center">
        {SOURCE_CREDIT.notice}
      </Text>
      <View className="flex-row flex-wrap justify-center gap-x-4 gap-y-1">
        {SOURCE_CREDIT.links.map((link) => (
          <Text
            key={link.url}
            variant="small"
            className="underline"
            accessibilityRole="link"
            onPress={() => void openLink(link.url, colors)}
          >
            {link.label}
          </Text>
        ))}
      </View>
    </View>
  );
}
