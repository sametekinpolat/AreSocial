import { ActivityIndicator, View } from "react-native";
import type { UseInfiniteQueryResult } from "@tanstack/react-query";
import { Button, InlineAlert, Text } from "@/components/ui";
import { errorMessage } from "@/lib/errors";
import { useTheme } from "@/theme/theme-provider";

/** The end of a list that loads more pages: loading the next one, why that failed with "Try again", or the end. */
export function ListFooter({
  query,
  loading,
  end,
}: {
  query: Pick<UseInfiniteQueryResult, "isFetchingNextPage" | "isError" | "error" | "hasNextPage"> & { fetchNextPage: () => Promise<unknown> };
  /** For screen readers while the next page loads. */
  loading: string;
  /** Shown after the last page. */
  end?: string;
}) {
  const { colors } = useTheme();
  if (query.isFetchingNextPage) {
    return (
      <View className="items-center py-6">
        <ActivityIndicator color={colors["fg-subtle"]} accessibilityLabel={loading} />
      </View>
    );
  }
  if (query.isError) {
    return (
      <View className="gap-3 pt-4">
        <InlineAlert tone="danger">{errorMessage(query.error)}</InlineAlert>
        <Button variant="soft" onPress={() => void query.fetchNextPage()}>
          Try again
        </Button>
      </View>
    );
  }
  if (query.hasNextPage || !end) return null;
  return (
    <Text variant="small" className="py-6 text-center">
      {end}
    </Text>
  );
}
