import { memo } from "react";
import { Platform, Pressable, Share, View } from "react-native";
import { router } from "expo-router";
import { Bookmark, BookmarkCheck, CalendarDays, MessageCircle, Pin, Share2 } from "lucide-react-native";
import { resolveCommunityColor } from "@aresocial/shared/design";
import { formatCount, handleLabel, postPath } from "@aresocial/shared/format";
import type { FeedPostData, PostCardData, PostEventInfo } from "@aresocial/shared/posts";
import { PostBody } from "@/components/rich-text/rich-text";
import { UserName, openProfile } from "@/components/user/user-name";
import { Avatar, Chip, RelativeTime, Text, UserBadge } from "@/components/ui";
import { cx } from "@/lib/cx";
import type { VoteValue } from "@/lib/votes";
import { siteUrl } from "@/lib/links";
import { useRsvp } from "@/hooks/use-events";
import { useSavePost } from "@/hooks/use-saved";
import { useVotePost } from "@/hooks/use-vote";
import { CommunityTheme, useTheme } from "@/theme/theme-provider";
import { useDoubleTapPress } from "./double-tap-upvote";
import { EventTicket } from "./event-ticket";
import { PostMediaView } from "./media";
import { PostOptions } from "./post-options";
import { VoteControl } from "./vote-control";

/**
 * Feed cards keep media posts clean, like the web: photo and video cards
 * (and links with a preview image) show only the header and media; the body
 * appears once the post is opened.
 */
function showsBodyInCard(post: PostCardData) {
  const media = post.media;
  if (!media) return true;
  if (media.kind === "link") return !media.preview?.imageUrl;
  return false;
}

export function sharePost(post: Pick<PostCardData, "id" | "title" | "communityName">) {
  const url = siteUrl(postPath(post.communityName, post.id, post.title));
  // iOS shares `url` as a link; Android only reads `message`.
  void Share.share({ title: post.title, message: url, url });
}

type Context = "feed" | "community" | "detail";

/**
 * A post, like the web's PostCard (#173), in the community's colour. In the
 * feed the meta row shows the community; in a community or on the post page
 * it shows the author. Votes and RSVPs work here; comments open the post.
 * Double-tapping anywhere on it upvotes it, except on its buttons, names
 * and links (#109); photos handle their own double-tap.
 *
 * Lists reuse a card for another post (#361). The keys on the media and body
 * start those fresh: first photo, video stopped, spoilers hidden.
 */
export const PostCard = memo(function PostCard({ post, context = "feed" }: { post: FeedPostData | PostCardData; context?: Context }) {
  const detail = context === "detail";
  const open = detail ? undefined : () => router.push({ pathname: "/posts/[id]", params: { id: post.id } });
  const { vote, upvote, isPending } = useVotePost(post);
  const { ref: cardRef, onPressIn, onPress, burst } = useDoubleTapPress({ onDouble: upvote, onSingle: open });

  return (
    <CommunityTheme
      name={post.communityName}
      className={cx("overflow-hidden rounded-card border", post.isPinned ? "border-tint-line bg-tint-softer" : "border-line bg-surface")}
    >
      {/* community colour edge */}
      <View className="absolute inset-y-0 left-0 w-1 bg-tint opacity-80" />
      <Pressable
        ref={cardRef}
        onPressIn={onPressIn}
        onPress={onPress}
        // Not one accessible element: VoiceOver would then skip every control inside (#429). It opens the
        // post from the title instead. TalkBack still stops on the card, because it can be pressed.
        accessible={false}
        className="gap-3 p-4 pl-5"
        accessibilityHint={detail ? undefined : "Opens the post"}
      >
        <MetaRow post={post} context={context} />

        {post.flair && <FlairChip post={post} flair={post.flair} />}

        {detail ? (
          <View className="gap-3">
            <Text accessibilityRole="header" className="font-display text-[26px] leading-8 text-fg tracking-tight">
              {post.title}
            </Text>
            {post.media && <PostMediaView key={post.id} media={post.media} onUpvote={upvote} />}
            {post.content || post.body ? (
              <PostBody key={post.id} content={post.content} body={post.body} />
            ) : (
              // Shown from a list's cached card while the full post loads (#206).
              !!post.excerpt && <Text className="font-body text-[15px] leading-6 text-fg">{post.excerpt}</Text>
            )}
          </View>
        ) : (
          <View className="gap-2.5">
            <CardTitle title={post.title} onOpen={open} />
            {post.media && <PostMediaView key={post.id} media={post.media} onUpvote={upvote} />}
            {/* Lists send a plain-text excerpt, not the whole document (#206). */}
            {showsBodyInCard(post) &&
              (post.content || post.body ? (
                <PostBody key={post.id} content={post.content} body={post.body} preview />
              ) : (
                !!post.excerpt && (
                  <Text numberOfLines={3} className="font-body text-[15px] leading-6 text-fg-muted">
                    {post.excerpt}
                  </Text>
                )
              ))}
          </View>
        )}

        {post.event && <PostEvent event={post.event} />}

        <ActionBar post={post} onVote={vote} voting={isPending} />
        {burst}
      </Pressable>
    </CommunityTheme>
  );
});

/**
 * The title in a list. For VoiceOver it's a heading that opens the post at
 * once (#429); on Android the card itself does that. The wrapper is there
 * because iOS doesn't read a hint from a Text. It takes no touches, so a tap
 * or double-tap on the title still reaches the card (#109).
 */
function CardTitle({ title, onOpen }: { title: string; onOpen?: () => void }) {
  const ios = Platform.OS === "ios";
  const text = (
    <Text accessibilityRole={ios ? undefined : "header"} className="font-body-semibold text-[19px] leading-6 text-fg">
      {title}
    </Text>
  );
  if (!ios) return text;
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title} accessibilityHint="Opens the post" onAccessibilityTap={onOpen}>
      {text}
    </View>
  );
}

/** The post's flair (#320): opens its community's feed filtered by it, like the web's link. */
function FlairChip({ post, flair }: { post: PostCardData; flair: NonNullable<PostCardData["flair"]> }) {
  return (
    <Chip
      label={flair.name}
      tone="tint"
      color={flair.colorHex}
      className="-mt-1"
      accessibilityLabel={`${flair.name} posts in c/${post.communityName}`}
      onPress={() => router.push({ pathname: "/communities/[name]", params: { name: post.communityName, flair: flair.id } })}
    />
  );
}

/** The event ticket with a working RSVP (#163). */
function PostEvent({ event }: { event: PostEventInfo }) {
  const { toggle, isPending } = useRsvp(event);
  return (
    <EventTicket
      startTime={event.startTime}
      endTime={event.endTime}
      participantCount={event.participantCount}
      isParticipating={event.isParticipating}
      onRsvp={toggle}
      disabled={isPending}
    />
  );
}

/** Hidden from screen readers: something beside it says or does the same. */
const REPEATED = { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" } as const;

function MetaRow({ post, context }: { post: FeedPostData | PostCardData; context: Context }) {
  const openCommunity = () => router.push({ pathname: "/communities/[name]", params: { name: post.communityName } });
  return (
    <View className="flex-row items-center gap-2.5">
      {context === "feed" ? (
        <>
          <Pressable onPress={openCommunity} hitSlop={2} {...REPEATED}>
            <Avatar name={post.communityName} shape="squircle" color={resolveCommunityColor(post.communityName)} />
          </Pressable>
          <View className="flex-1">
            <Text onPress={openCommunity} accessibilityRole="link" numberOfLines={1} className="font-body-bold text-sm text-fg">
              c/{post.communityName}
            </Text>
            <View className="flex-row items-center">
              <AuthorName post={post} className="font-body text-xs text-fg-muted" />
              <Text {...REPEATED} className="text-fg-subtle">
                {"  •  "}
              </Text>
              <RelativeTime date={post.createdAt} className="font-body text-xs text-fg-muted" />
            </View>
          </View>
        </>
      ) : (
        <>
          <Pressable
            onPress={post.authorUsername ? () => openProfile(post.authorUsername!) : undefined}
            disabled={!post.authorUsername}
            hitSlop={2}
            accessibilityRole={post.authorUsername ? "link" : undefined}
            accessibilityLabel={handleLabel(post.authorHandle, post.authorUsername)}
            {...(context === "community" && REPEATED)}
          >
            <Avatar name={post.authorHandle} uri={post.authorImage} />
          </Pressable>
          <View className="flex-1">
            <View className="flex-row items-center">
              <AuthorName post={post} className="font-body-bold text-sm text-fg" />
            </View>
            <RelativeTime date={post.createdAt} suffix numberOfLines={1} className="font-body text-xs text-fg-muted" />
          </View>
        </>
      )}
      <View className="flex-row items-center gap-1.5">
        {post.isPinned && <Chip label="Pinned" tone="tint" icon={Pin} />}
        {post.event && <Chip label="Event" tone="event" icon={CalendarDays} />}
        {/* On its own page, a deleted post leaves the screen. */}
        <PostOptions post={post} onDeleted={context === "detail" ? () => router.back() : undefined} />
      </View>
    </View>
  );
}

/** The author, then their badge beside the text, not in it: VoiceOver can't reach a button inside a Text (#429). */
function AuthorName({ post, className }: { post: PostCardData; className: string }) {
  return (
    <>
      <Text numberOfLines={1} className={cx("flex-shrink", className)}>
        <UserName username={post.authorUsername} label={post.authorHandle} className={className} />
      </Text>
      {post.authorBadge && <UserBadge badge={post.authorBadge} className="ml-1" />}
    </>
  );
}

/** Score, comments, save and share, like the web's action bar. */
function ActionBar({ post, onVote, voting }: { post: PostCardData; onVote: (value: VoteValue) => void; voting: boolean }) {
  const { colors } = useTheme();
  const save = useSavePost(post);
  return (
    <View className="-mx-1 flex-row items-center gap-2 pt-0.5">
      <VoteControl score={post.upvotes - post.downvotes} myVote={post.myVote} onVote={onVote} disabled={voting} />
      <View
        accessible
        accessibilityLabel={`${post.commentCount} ${post.commentCount === 1 ? "comment" : "comments"}`}
        className="h-10 flex-row items-center gap-2 rounded-chip bg-surface-2 px-4"
      >
        <MessageCircle size={18} color={colors["fg-muted"]} />
        <Text className="font-body-semibold text-sm text-fg-muted">{formatCount(post.commentCount)}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={post.isSaved ? "Unsave post" : "Save post"}
        accessibilityState={{ selected: post.isSaved, disabled: save.isPending }}
        onPress={save.toggle}
        disabled={save.isPending}
        hitSlop={2}
        className="ml-auto h-10 flex-row items-center gap-2 rounded-chip px-3 active:bg-surface-2"
      >
        {post.isSaved ? <BookmarkCheck size={18} color={colors["tint-text"]} /> : <Bookmark size={18} color={colors["fg-muted"]} />}
        <Text className={cx("font-body-semibold text-sm", post.isSaved ? "text-tint-text" : "text-fg-muted")}>
          {post.isSaved ? "Saved" : "Save"}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Share"
        onPress={() => sharePost(post)}
        hitSlop={2}
        className="h-10 flex-row items-center gap-2 rounded-chip px-3 active:bg-surface-2"
      >
        <Share2 size={18} color={colors["fg-muted"]} />
        <Text className="font-body-semibold text-sm text-fg-muted">Share</Text>
      </Pressable>
    </View>
  );
}
