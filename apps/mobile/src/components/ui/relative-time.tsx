import type { TextProps } from "react-native";
import { formatRelativeDate } from "@aresocial/shared/format";
import { Text } from "./text";

const FULL = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

/** "5m" or "12 Mar 2026", like the web's; screen readers hear the full date. */
export function RelativeTime({
  date,
  suffix = false,
  ...props
}: { date: string; suffix?: boolean; className?: string } & Omit<TextProps, "children">) {
  const d = new Date(date);
  return (
    <Text accessibilityLabel={FULL.format(d)} {...props}>
      {formatRelativeDate(d, { suffix })}
    </Text>
  );
}
