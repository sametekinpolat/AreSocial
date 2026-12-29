import { View } from "react-native";
import { cx } from "@/lib/cx";
import { Text } from "./text";

/** Unread count on a bar's icon, in the web badge's colours. Nothing at 0; place it with `className`. */
export function CountBadge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <View className={cx("absolute min-w-4 items-center rounded-full border-2 bg-up px-1", className)}>
      <Text className="font-body-bold text-[9px] leading-3 text-up-fg">{count > 99 ? "99+" : count}</Text>
    </View>
  );
}
