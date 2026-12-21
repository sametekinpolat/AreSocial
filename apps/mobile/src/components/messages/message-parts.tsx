import { Pressable, View } from "react-native";
import { router } from "expo-router";
import type { ConversationSummary, MessagePerson } from "@aresocial/shared/api";
import { linkify } from "@aresocial/shared/linkify";
import { previewOf } from "@aresocial/shared/message-format";
import { Avatar, RelativeTime, Text, UserBadge } from "@/components/ui";
import { cx } from "@/lib/cx";
import { openLink } from "@/lib/links";
import { useTheme } from "@/theme/theme-provider";

/** Pieces of the Messages screens (#341), like the web's (#340). */

/** "u/ada", or "Deleted account". */
export const personName = (p: MessagePerson) => (p.deleted ? p.handle : `u/${p.handle}`);

/** Plain text with tappable http(s) links (shared `linkify`). */
export function MessageText({ text, className, linkClassName }: { text: string; className?: string; linkClassName?: string }) {
  const { colors } = useTheme();
  return (
    <Text className={className}>
      {linkify(text).map((part, i) =>
        part.kind === "text" ? (
          part.text
        ) : (
          <Text
            key={i}
            accessibilityRole="link"
            onPress={() => void openLink(part.href, colors)}
            className={cx("underline", linkClassName)}
          >
            {part.text}
          </Text>
        )
      )}
    </Text>
  );
}

/** Avatar, name and staff badge. */
export function PersonLine({ person, size = "md" }: { person: MessagePerson; size?: "sm" | "md" }) {
  return (
    <View className="min-w-0 flex-row items-center gap-2.5">
      <Avatar name={person.handle} uri={person.image} size={size} />
      <Text numberOfLines={1} className={cx("shrink font-body-semibold text-[15px]", person.deleted ? "text-fg-muted" : "text-fg")}>
        {personName(person)}
      </Text>
      {person.badge && <UserBadge badge={person.badge} />}
    </View>
  );
}

/** One inbox row; opens the conversation. */
export function InboxRow({ conversation: c, viewerId }: { conversation: ConversationSummary; viewerId: string | null }) {
  const gone = c.lastMessage && c.lastMessage.state !== "visible";
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${personName(c.other)}${c.unread > 0 ? `, ${c.unread} unread` : ""}`}
      onPress={() => router.push(`/messages/${c.id}`)}
      className="flex-row items-center gap-3 border-b border-line px-4 py-3 active:bg-surface-2"
    >
      <Avatar name={c.other.handle} uri={c.other.image} size="md" />
      <View className="min-w-0 flex-1">
        <View className="flex-row items-baseline gap-2">
          <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
            <Text numberOfLines={1} className={cx("shrink font-body-semibold text-[15px]", c.other.deleted ? "text-fg-muted" : "text-fg")}>
              {personName(c.other)}
            </Text>
            {c.other.badge && <UserBadge badge={c.other.badge} />}
          </View>
          <RelativeTime date={c.lastMessageAt} className="font-body text-xs text-fg-subtle" />
        </View>
        <View className="flex-row items-center gap-2">
          <Text
            numberOfLines={1}
            className={cx(
              "min-w-0 flex-1 text-sm",
              c.unread > 0 ? "font-body-semibold text-fg" : "font-body text-fg-muted",
              gone && "italic"
            )}
          >
            {previewOf(c.lastMessage, viewerId)}
          </Text>
          {c.unread > 0 && <View className="size-2.5 rounded-full bg-up" />}
        </View>
      </View>
    </Pressable>
  );
}
