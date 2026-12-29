import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { ArrowBigUp } from "lucide-react-native";
import type { ProfileComment } from "@aresocial/shared/api";
import { formatCount } from "@aresocial/shared/format";
import { Avatar, RelativeTime, Text } from "@/components/ui";
import { cx } from "@/lib/cx";
import { postRoute } from "@/lib/routes";
import { useTheme } from "@/theme/theme-provider";

/**
 * A comment shown away from its thread, with the post it's on: a profile's
 * Comments tab (#163) and the Saved list (#108). Tapping it opens the comment.
 * It leads with the author's photo (#265), or initials of `authorName`.
 * `author` adds who wrote it; `action` sits at the top right, beside the card
 * and not in it: the card is one accessible element, so VoiceOver would skip it (#429).
 */
export function CommentSummaryCard({
  comment,
  authorName,
  author,
  action,
}: {
  comment: ProfileComment;
  authorName: string;
  author?: string;
  action?: ReactNode;
}) {
  const { colors } = useTheme();
  const open = () => router.push(postRoute(comment.postId, comment.id));
  const card = (
    <Pressable
      accessibilityRole="link"
      accessibilityHint="Opens the comment"
      onPress={open}
      className="gap-1.5 rounded-card border border-line bg-surface p-4 active:bg-surface-2"
    >
      <View className={cx("flex-row items-center gap-2", action && "pr-10")}>
        <Avatar name={authorName} uri={comment.authorImage} size="xs" />
        <Text numberOfLines={1} className="flex-shrink font-body-semibold text-xs text-fg-muted">
          c/{comment.communityName}
        </Text>
        {author && (
          <Text numberOfLines={1} className="flex-shrink font-body text-xs text-fg-subtle">
            {author}
          </Text>
        )}
        <RelativeTime date={comment.createdAt} className="font-body text-xs text-fg-subtle" />
      </View>
      <Text numberOfLines={2} className="font-body-semibold text-sm text-fg-muted">
        on “{comment.postTitle}”
      </Text>
      <Text numberOfLines={4} className="font-body text-[15px] leading-6 text-fg">
        {comment.body}
      </Text>
      <View className="flex-row items-center gap-0.5">
        <ArrowBigUp size={16} color={comment.score < 0 ? colors.danger : colors["fg-muted"]} />
        <Text className={cx("font-body-semibold text-xs", comment.score < 0 ? "text-danger" : "text-fg-muted")}>
          {formatCount(comment.score)}
        </Text>
      </View>
    </Pressable>
  );
  if (!action) return card;
  return (
    <View>
      {card}
      <View className="absolute right-2 top-2">{action}</View>
    </View>
  );
}
