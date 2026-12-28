import { useState } from "react";
import { Pressable, Share, View } from "react-native";
import { Stack, router } from "expo-router";
import { Image } from "expo-image";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowBigUp,
  Ban,
  Bookmark,
  CalendarDays,
  CloudOff,
  Crown,
  Ellipsis,
  FileText,
  Flag,
  Lock,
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
import type { UserProfileResponse } from "@aresocial/shared/api";
import { resolveCommunityColor } from "@aresocial/shared/design";
import { formatCount, formatKarma, formatMonthYear } from "@aresocial/shared/format";
import { CommentSummaryCard } from "@/components/comments/comment-summary-card";
import { PostList } from "@/components/post/post-list";
import { openReport } from "@/components/safety/safety-menu-items";
import {
  Avatar,
  Button,
  Card,
  Chip,
  EmptyState,
  InlineAlert,
  MenuItem,
  Screen,
  SectionCard,
  SegmentedControl,
  Sheet,
  Skeleton,
  Text,
  UserBadge,
} from "@/components/ui";
import { useBlockActions } from "@/hooks/use-blocks";
import { MessageButton } from "@/components/messages/message-button";
import { refreshFromTop } from "@/hooks/use-posts";
import { profileKeys, useProfile, useProfileComments, useProfilePosts } from "@/hooks/use-profile";
import { cx } from "@/lib/cx";
import { errorMessage, isApiError } from "@/lib/errors";
import { ACCOUNT_BEING_DELETED } from "@aresocial/shared/validations/account-deletion";
import {
  hiddenFromOthersMessage,
  profileHiddenMessage,
  type ProfileSection,
} from "@aresocial/shared/validations/profile-privacy";
import { siteUrl } from "@/lib/links";
import { useSession } from "@/providers/session";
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
  // #317: posts they hid from you aren't fetched; the tab shows a notice instead.
  const postsHidden = profile.data?.hidden.posts ?? false;
  const posts = useProfilePosts(username, !!profile.data && !blocked && !postsHidden);
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all([profile.refetch(), tab === "comments" ? refreshFromTop(queryClient, profileKeys.comments(username)) : undefined]);

  return (
    <CommunityTheme name={username} style={{ flex: 1 }}>
      <Stack.Screen options={{ title: `u/${username}` }} />
      {profile.data ? (
        <PostList
          query={posts}
          queryKey={profileKeys.posts(username)}
          onRefresh={refresh}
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
              {tab === "posts" && !blocked && <HiddenFromOthersNote section="posts" data={profile.data} />}
            </View>
          }
          footer={tab === "posts" && !blocked && !postsHidden ? undefined : <TabBody tab={tab} data={profile.data} />}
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
          {isApiError(profile.error, "NOT_FOUND") && profile.error.message === ACCOUNT_BEING_DELETED ? (
            <EmptyState icon={UserX} title={ACCOUNT_BEING_DELETED} />
          ) : isApiError(profile.error, "NOT_FOUND") ? (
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
  const signedIn = useSession().status === "signed-in";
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
            <Button size="sm" variant="outline" icon={Settings} onPress={() => router.push("/settings")}>
              Edit profile
            </Button>
          )}
          {isOwnProfile && (
            <Button size="sm" variant="outline" icon={Bookmark} onPress={() => router.push("/saved")} accessibilityLabel="Saved">
              Saved
            </Button>
          )}
          {/* Message (#341), next to Share; not after a block (the profile shows the Unblock button instead). */}
          {!isOwnProfile && signedIn && !data.viewerHasBlocked && <MessageButton userId={user.id} username={user.username} />}
          <Button size="sm" variant="outline" icon={Share2} onPress={() => shareProfile(user.username)} accessibilityLabel="Share profile">
            Share
          </Button>
          {!isOwnProfile && <ProfileOptions data={data} />}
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

      {data.badges.length > 0 && (
        // #138: staff title, global moderator, team roles, in the order the API sends. Managed on the website.
        <View accessibilityLabel="Badges" className="mt-3 flex-row flex-wrap gap-4">
          {data.badges.map((b) => (
            <UserBadge key={b.id ?? b.category} badge={b} variant="full" />
          ))}
        </View>
      )}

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

/** `value` is `null` when they hid that list from you (#317): a lock stands in for the number. */
function StatTile({ icon: Icon, label, value, onPress }: { icon: LucideIcon; label: string; value: number | null; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value === null ? `${label}: private` : `${formatCount(value)} ${label.toLowerCase()}`}
      onPress={onPress}
      className="flex-1 gap-1 rounded-card border border-line bg-surface p-3 active:bg-surface-2"
    >
      <Icon size={16} color={colors["tint-text"]} />
      {value === null ? (
        <View className="h-7 justify-center">
          <Lock size={20} color={colors.fg} />
        </View>
      ) : (
        <Text className="font-display text-xl text-fg">{formatCount(value)}</Text>
      )}
      <Text variant="small">{label}</Text>
    </Pressable>
  );
}

/** #317: the owner and global moderators see hidden lists, marked as hidden from others. */
function HiddenFromOthersNote({ section, data }: { section: ProfileSection; data: UserProfileResponse }) {
  if (!data.hiddenFromOthers[section]) return null;
  return <InlineAlert tone="tint">{hiddenFromOthersMessage(data.isOwnProfile, data.user.username)}</InlineAlert>;
}

function TabBody({ tab, data }: { tab: Tab; data: UserProfileResponse }) {
  if ((tab === "posts" || tab === "comments") && data.viewerHasBlocked) {
    return (
      <View className="gap-3">
        <InlineAlert tone="warning">{`You blocked u/${data.user.username}, so their posts and comments are hidden.`}</InlineAlert>
        <UnblockButton data={data} />
      </View>
    );
  }
  // #317: in place of a list they hid from you.
  if (tab !== "about" && data.hidden[tab]) {
    return <EmptyState icon={Lock} title={profileHiddenMessage(data.user.username, tab)} />;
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
      <HiddenFromOthersNote section="comments" data={data} />
      {items.map((comment) => (
        <CommentSummaryCard key={comment.id} comment={comment} authorName={data.user.username} />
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

function Communities({ data }: { data: UserProfileResponse }) {
  if (data.communities.length === 0) {
    return <EmptyState icon={Users} title={`${who(data)} joined any communities`} />;
  }
  return (
    <View className="gap-2">
      <HiddenFromOthersNote section="communities" data={data} />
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

/**
 * Report and Block for someone else's profile (#163), behind a "…" button.
 * Guests don't see it. Blocking asks first; unblocking doesn't.
 */
function ProfileOptions({ data }: { data: UserProfileResponse }) {
  const { status } = useSession();
  const { colors } = useTheme();
  const { confirmBlock, unblock, isPending } = useBlockActions();
  const [open, setOpen] = useState(false);
  if (status !== "signed-in") return null;
  const handle = `u/${data.user.username}`;
  const fromMenu = (action: () => void) => () => {
    setOpen(false);
    action();
  };
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Profile options"
        disabled={isPending}
        onPress={() => setOpen(true)}
        hitSlop={4}
        className="size-9 items-center justify-center rounded-full border border-line-strong bg-surface active:bg-surface-2"
      >
        <Ellipsis size={18} color={colors.fg} />
      </Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} title={handle}>
        <View className="gap-1">
          <MenuItem icon={Flag} label="Report user" onPress={fromMenu(() => openReport("user", data.user.id, handle))} />
          {data.viewerHasBlocked ? (
            <MenuItem icon={Ban} label={`Unblock ${handle}`} onPress={fromMenu(() => unblock(data.user.id, handle))} />
          ) : (
            <MenuItem icon={Ban} label={`Block ${handle}`} danger onPress={fromMenu(() => confirmBlock(data.user.id, handle))} />
          )}
        </View>
      </Sheet>
    </>
  );
}

function UnblockButton({ data }: { data: UserProfileResponse }) {
  const { unblock, isPending } = useBlockActions();
  const handle = `u/${data.user.username}`;
  return (
    <Button variant="outline" icon={Ban} loading={isPending} onPress={() => unblock(data.user.id, handle)}>
      {`Unblock ${handle}`}
    </Button>
  );
}
