import { useState } from "react";
import { Pressable, Share, View } from "react-native";
import { Stack, router } from "expo-router";
import { Image } from "expo-image";
import {
  ArrowBigUp,
  CalendarDays,
  CloudOff,
  Crown,
  FileText,
  MessageCircle,
  PenLine,
  Settings,
  Share2,
  ShieldAlert,
  ShieldCheck,
  UserX,
  Users,
  type LucideIcon,
} from "lucide-react-native";
import type { ProfileComment, UserProfileResponse } from "@aresocial/shared/api";
import { resolveCommunityColor } from "@aresocial/shared/design";
import { formatCount, formatKarma, formatMonthYear } from "@aresocial/shared/format";
import { PostList } from "@/components/post/post-list";
import {
  Avatar,
  Button,
  Card,
  Chip,
  EmptyState,
  InlineAlert,
  RelativeTime,
  Screen,
  SectionCard,
  SegmentedControl,
  Skeleton,
  Text,
} from "@/components/ui";
import { useProfile, useProfileComments, useProfilePosts } from "@/hooks/use-profile";
import { cx } from "@/lib/cx";
import { errorMessage, isApiError } from "@/lib/errors";
import { siteUrl } from "@/lib/links";
import { CommunityTheme, useTheme } from "@/theme/theme-provider";

type Tab = "posts" | "comments" | "communities" | "about";

/**
 * Someone's profile (#163), like the web's on a phone: banner, avatar and
 * name, stat tiles, then Posts / Comments / Communities / About tabs. Shown
 * by the `/u/[username]` route and by the Profile tab for your own account.
 */
export function ProfileView({ username }: { username: string }) {
  const profile = useProfile(username);
  const [tab, setTab] = useState<Tab>("posts");
  const blocked = profile.data?.viewerHasBlocked ?? false;
  const posts = useProfilePosts(username, !!profile.data && !blocked);

  return (
    <CommunityTheme name={username} style={{ flex: 1 }}>
      <Stack.Screen options={{ title: `u/${username}` }} />
      {profile.data ? (
        <PostList
          query={posts}
          context="feed"
          header={
            <View className="gap-4 pb-3">
              <ProfileHeader data={profile.data} onTab={setTab} />
              <SegmentedControl
                label="Profile sections"
                value={tab}
                onChange={setTab}
                options={[
                  { value: "posts", label: "Posts" },
                  { value: "comments", label: "Comments" },
                  { value: "communities", label: "Communities" },
                  { value: "about", label: "About" },
                ]}
              />
            </View>
          }
          footer={tab === "posts" && !blocked ? undefined : <TabBody tab={tab} data={profile.data} />}
          empty={{
            icon: FileText,
            title: `${who(profile.data)} posted yet`,
            description: profile.data.isOwnProfile
              ? "Share something with one of your communities."
              : "Their posts will show up here.",
          }}
        />
      ) : profile.isPending ? (
        <View accessibilityLabel="Loading profile" className="gap-3 p-3">
          <Skeleton className="h-28 w-full rounded-card" />
          <Skeleton className="size-20 rounded-full" />
          <Skeleton className="h-7 w-1/2" />
          <Skeleton className="h-4 w-1/3" />
        </View>
      ) : (
        <Screen>
          {isApiError(profile.error, "NOT_FOUND") ? (
            <EmptyState
              icon={UserX}
              title="This account isn't available"
              description="It may have been deleted, or the username may have changed."
            />
          ) : (
            <EmptyState
              icon={CloudOff}
              tone="danger"
              title="Couldn't load this profile"
              description={errorMessage(profile.error)}
              action={<Button onPress={() => void profile.refetch()}>Try again</Button>}
            />
          )}
        </Screen>
      )}
    </CommunityTheme>
  );
}

/** "You haven't" or "u/ada hasn't", for the empty states. */
const who = (data: UserProfileResponse) => (data.isOwnProfile ? "You haven't" : `u/${data.user.username} hasn't`);

function shareProfile(username: string) {
  const url = siteUrl(`/u/${username}`);
  // iOS shares `url` as a link; Android only reads `message`.
  void Share.share({ title: `u/${username} on AreSocial`, message: url, url });
}

function ProfileHeader({ data, onTab }: { data: UserProfileResponse; onTab: (tab: Tab) => void }) {
  const { user, stats, isOwnProfile } = data;
  const name = user.name && user.name !== user.username ? user.name : null;
  return (
    <View>
      {user.bannerImageUrl ? (
        <Image
          source={{ uri: user.bannerImageUrl }}
          contentFit="cover"
          accessibilityIgnoresInvertColors
          style={{ height: 112, borderRadius: 20 }}
        />
      ) : (
        <View className="h-28 rounded-card bg-tint opacity-90" />
      )}
      <View className="-mt-10 flex-row items-end gap-2">
        <View className="ml-3 rounded-full border-4 border-canvas">
          <Avatar name={user.username} uri={user.image} size="xl" />
        </View>
        <View className="ml-auto flex-row gap-2 pb-1">
          {isOwnProfile && (
            <Button size="sm" variant="outline" icon={Settings} onPress={() => router.push("/edit-profile")}>
              Edit profile
            </Button>
          )}
          <Button size="sm" variant="outline" icon={Share2} onPress={() => shareProfile(user.username)} accessibilityLabel="Share profile">
            Share
          </Button>
        </View>
      </View>

      <Text accessibilityRole="header" className="mt-3 font-display text-3xl text-fg tracking-tight">
        {name ?? `u/${user.username}`}
      </Text>
      <View className="mt-1 flex-row flex-wrap items-center gap-x-3 gap-y-1">
        {name && <Text className="font-body-semibold text-sm text-tint-text">u/{user.username}</Text>}
        <View className="flex-row items-center gap-1">
          <CalendarDaysIcon />
          <Text variant="small">Joined {formatMonthYear(user.createdAt)}</Text>
        </View>
        {isOwnProfile && <Chip tone="tint" label="That's you" />}
      </View>

      <View className="mt-4 flex-row gap-2">
        <StatTile icon={FileText} label="Posts" value={stats.posts} onPress={() => onTab("posts")} />
        <StatTile icon={MessageCircle} label="Comments" value={stats.comments} onPress={() => onTab("comments")} />
        <StatTile icon={Users} label="Communities" value={stats.communities} onPress={() => onTab("communities")} />
      </View>
    </View>
  );
}

function CalendarDaysIcon() {
  const { colors } = useTheme();
  return <CalendarDays size={14} color={colors["fg-muted"]} />;
}

function StatTile({ icon: Icon, label, value, onPress }: { icon: LucideIcon; label: string; value: number; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${formatCount(value)} ${label.toLowerCase()}`}
      onPress={onPress}
      className="flex-1 gap-1 rounded-card border border-line bg-surface p-3 active:bg-surface-2"
    >
      <Icon size={16} color={colors["tint-text"]} />
      <Text className="font-display text-xl text-fg">{formatCount(value)}</Text>
      <Text variant="small">{label}</Text>
    </Pressable>
  );
}

function TabBody({ tab, data }: { tab: Tab; data: UserProfileResponse }) {
  if ((tab === "posts" || tab === "comments") && data.viewerHasBlocked) {
    return (
      <InlineAlert tone="warning">
        {`You blocked u/${data.user.username}, so their posts and comments are hidden. You can unblock them on the web under Settings → Privacy.`}
      </InlineAlert>
    );
  }
  if (tab === "comments") return <Comments data={data} />;
  if (tab === "communities") return <Communities data={data} />;
  return <About data={data} />;
}

function Comments({ data }: { data: UserProfileResponse }) {
  const comments = useProfileComments(data.user.username);
  const items = comments.data?.pages.flatMap((page) => page.items) ?? [];

  if (comments.isPending) {
    return (
      <View accessibilityLabel="Loading comments" className="gap-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24 w-full rounded-card" />
        ))}
      </View>
    );
  }
  if (comments.isError && items.length === 0) {
    return (
      <EmptyState
        icon={CloudOff}
        tone="danger"
        title="Couldn't load comments"
        description={errorMessage(comments.error)}
        action={<Button onPress={() => void comments.refetch()}>Try again</Button>}
      />
    );
  }
  if (items.length === 0) return <EmptyState icon={MessageCircle} title={`${who(data)} commented yet`} />;

  return (
    <View className="gap-3">
      {items.map((comment) => (
        <CommentCard key={comment.id} comment={comment} />
      ))}
      {comments.isError && <InlineAlert tone="danger">{errorMessage(comments.error)}</InlineAlert>}
      {comments.hasNextPage && (
        <Button variant="soft" loading={comments.isFetchingNextPage} onPress={() => void comments.fetchNextPage()}>
          Show more comments
        </Button>
      )}
    </View>
  );
}

function CommentCard({ comment }: { comment: ProfileComment }) {
  const { colors } = useTheme();
  const open = () => router.push({ pathname: "/posts/[id]", params: { id: comment.postId } });
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityHint="Opens the post"
      onPress={open}
      className="gap-1.5 rounded-card border border-line bg-surface p-4 active:bg-surface-2"
    >
      <View className="flex-row items-center gap-2">
        <Avatar name={comment.communityName} size="xs" shape="squircle" color={resolveCommunityColor(comment.communityName)} />
        <Text numberOfLines={1} className="flex-shrink font-body-semibold text-xs text-fg-muted">
          c/{comment.communityName}
        </Text>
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
}

function Communities({ data }: { data: UserProfileResponse }) {
  if (data.communities.length === 0) {
    return <EmptyState icon={Users} title={`${who(data)} joined any communities`} />;
  }
  return (
    <View className="gap-2">
      {data.communities.map((c) => (
        <Pressable
          key={c.id}
          accessibilityRole="link"
          onPress={() => router.push({ pathname: "/communities/[name]", params: { name: c.name } })}
          className="flex-row items-center gap-3 rounded-card border border-line bg-surface p-3 active:bg-surface-2"
        >
          <Avatar name={c.name} shape="squircle" color={resolveCommunityColor(c.name)} />
          <View className="flex-1 gap-0.5">
            <Text numberOfLines={1} className="font-body-bold text-sm text-fg">
              c/{c.name}
            </Text>
            <Text variant="small" numberOfLines={1}>
              {`${formatCount(c.memberCount)} ${c.memberCount === 1 ? "member" : "members"}`}
              {c.description ? ` · ${c.description}` : ""}
            </Text>
          </View>
          {c.isNsfw && <Chip tone="danger" icon={ShieldAlert} label="NSFW" />}
          {c.viewerIsMember && !data.isOwnProfile && <Chip tone="tint" label="Joined" />}
        </Pressable>
      ))}
    </View>
  );
}

/** Karma (with the post / comment split) and the communities they moderate. */
function About({ data }: { data: UserProfileResponse }) {
  const { user, moderates } = data;
  const total = user.postKarma + user.commentKarma;
  const share = total > 0 ? Math.max(0, Math.min(1, user.postKarma / total)) : 0.5;
  return (
    <View className="gap-4">
      <SectionCard title="Karma" icon={ArrowBigUp} description="Earned from upvotes on posts and comments.">
        <Text className={cx("font-display text-4xl", total < 0 ? "text-danger" : "text-fg")}>{formatKarma(total)}</Text>
        <View accessibilityLabel={`${user.postKarma} from posts, ${user.commentKarma} from comments`} className="gap-2">
          <View className="h-2 flex-row overflow-hidden rounded-full bg-surface-2">
            <View className="bg-tint" style={{ flex: share }} />
            <View className="bg-event" style={{ flex: 1 - share }} />
          </View>
          <View className="flex-row justify-between">
            <Text variant="small">Posts {formatKarma(user.postKarma)}</Text>
            <Text variant="small">Comments {formatKarma(user.commentKarma)}</Text>
          </View>
        </View>
      </SectionCard>

      {moderates.length > 0 && (
        <SectionCard title="Moderates" icon={ShieldCheck}>
          <View className="gap-1">
            {moderates.map((m) => (
              <Pressable
                key={m.name}
                accessibilityRole="link"
                onPress={() => router.push({ pathname: "/communities/[name]", params: { name: m.name } })}
                className="flex-row items-center gap-3 rounded-[14px] p-2 active:bg-surface-2"
              >
                <Avatar name={m.name} size="sm" shape="squircle" color={resolveCommunityColor(m.name)} />
                <Text numberOfLines={1} className="flex-1 font-body-semibold text-sm text-fg">
                  c/{m.name}
                </Text>
                {m.role === "owner" ? <Chip tone="warning" icon={Crown} label="Owner" /> : <Chip tone="tint" label="Mod" />}
              </Pressable>
            ))}
          </View>
        </SectionCard>
      )}

      {data.isOwnProfile && (
        <Card className="flex-row items-center gap-3 p-4">
          <PenLineIcon />
          <Text variant="small" className="flex-1">
            Avatar and banner uploads come to the app with photo uploads. For now, change them on the web.
          </Text>
        </Card>
      )}
    </View>
  );
}

function PenLineIcon() {
  const { colors } = useTheme();
  return <PenLine size={18} color={colors["fg-muted"]} />;
}
