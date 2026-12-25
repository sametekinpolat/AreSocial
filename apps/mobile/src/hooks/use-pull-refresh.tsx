import { useState } from "react";
import { RefreshControl } from "react-native";
import { useTheme } from "@/theme/theme-provider";

/**
 * Pull to refresh for a list or scroll view's `refreshControl`, in the kit's
 * colours. The spinner shows only for a pull, not for other reloads (#209, #376).
 */
export function usePullRefresh(refresh: () => Promise<unknown>) {
  const { colors } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  };
  return (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={() => void onRefresh()}
      tintColor={colors["fg-subtle"]}
      colors={[colors.tint]}
      progressBackgroundColor={colors.surface}
    />
  );
}
