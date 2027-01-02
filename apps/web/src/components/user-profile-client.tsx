"use client";

import { ProfileBadges, type BadgeAdmin } from "@/components/badges/profile-badges";
import type { BadgeDisplay } from "@aresocial/shared/badges";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ArrowBigUp,
  CalendarDays,
  Check,
  Crown,
  Ellipsis,
  FileText,
  Flag,
  Info,
  Lock,
  MessageCircle,
  PenLine,
  Settings,
  Share2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { AuthPrompt } from "@/components/auth/auth-prompt";
import { BlockButton } from "@/components/blocks/block-button";
import { BlockedNotice } from "@/components/blocks/blocked-notice";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ReportSheet } from "@/components/reports/report-sheet";
import { MessageButton } from "@/components/messages/message-button";
import type { MessageEligibility, Page } from "@aresocial/shared/api";
import { Chip } from "@/components/ui/chip";
import { Cover } from "@/components/ui/cover";
import { EmptyState } from "@/components/ui/empty-state";
import { Item, ItemList, ItemMeta, MetaDot } from "@/components/ui/item-list";
import { RelativeTime } from "@/components/ui/relative-time";
import { SectionCard } from "@/components/ui/section-card";
import { SectionPanel, SectionTabList, SectionTabs, type SegmentedOption } from "@/components/ui/segmented-control";
import { SplitBar } from "@/components/ui/split-bar";
import { StatTile } from "@/components/ui/stat-tile";
import { CommunityAvatar } from "@/components/community/community-avatar";
import { CommunityCard, type CommunityCardData } from "@/components/community/community-card";
import { CommunityTheme } from "@/components/community/community-theme";
import { CommentScore } from "@/components/comments/comment-score";
import { PostCard, type PostCardData } from "@/components/post/post-card";
import { FeedMore } from "@/components/post/feed-more";
import { ItemListSkeleton } from "@/components/loading/skeletons";
import { loadProfileCommentsAction, loadProfilePostsAction } from "@/actions/feed";
import type { Dated } from "@/lib/dated";
import { COMPOSE_FALLBACK_HREF } from "@/lib/compose";
import { formatCount, formatMonthYear } from "@/lib/format";
import { ViewerDate } from "@/components/viewer-clock";
import { cn, commentPath, formatKarma } from "@/lib/utils";
import { useInfiniteFeed } from "@/hooks/use-infinite-feed";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useShare } from "@/hooks/use-share";
import { InlineAlert } from "@/components/ui/inline-alert";
import {
  hiddenFromOthersMessage,
  profileHiddenMessage,
  type ProfileHidden,
  type ProfileSection,
} from "@aresocial/shared/validations/profile-privacy";

type ProfileUser = {
  id: string;
  username: string;
  displayName: string | null;
  image: string | null;
  bannerImageUrl: string | null;
  postKarma: number;
  commentKarma: number;
  createdAt: string;
};

type ProfileComment = Dated & {
  id: string;
  body: string;
  score: number;
  createdAt: string;
  postId: string;
  postTitle: string;
  communityName: string;
  authorImage: string | null;
};

type UserProfileClientProps = {
  user: ProfileUser;
  isOwnProfile: boolean;
  /** The viewer blocked this user: posts and comments are replaced by a notice. */
  viewerHasBlocked: boolean;
  /** Communities (from this profile) the viewer has joined. */
  viewerJoinedIds: string[];
  /** Lists the user hid from the viewer (#317): a "made their … private" notice instead. */
  hidden: ProfileHidden;
  /** Lists hidden from others that the viewer (owner or global moderator) still sees. */
  hiddenFromOthers: ProfileHidden;
  /** `null` when that list is hidden from the viewer. */
  stats: { posts: number | null; comments: number | null; communities: number | null };
  /** The first batch of each; the rest loads as the reader scrolls (#362). */
  posts: Page<PostCardData & Dated>;
  comments: Page<ProfileComment>;
  communities: CommunityCardData[];
  moderates: { name: string; role: "owner" | "moderator" }[];
  /** Staff title, global moderator and team badges, in display order (#138). */
  badges: BadgeDisplay[];
  /** Global moderators: assign and revoke. */
  badgeAdmin?: BadgeAdmin | null;
  /** Signed in and someone else's profile: whether you can message them (#340). */
  messaging?: MessageEligibility | null;
};

const TABS = ["posts", "comments", "communities", "about"] as const;
type Tab = (typeof TABS)[number];

/** The open tab, kept in the address so Back returns to it (#362). Switching replaces the address, so it adds no step to Back. */
function useTab() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab = TABS.find((t) => t === searchParams.get("tab")) ?? "posts";
  const setTab = (next: Tab) => {
    const params = new URLSearchParams(searchParams);
    if (next === "posts") params.delete("tab");
    else params.set("tab", next);
    window.history.replaceState(null, "", params.size ? `${pathname}?${params}` : pathname);
  };
  return [tab, setTab] as const;
}

// ─── Side panels (right rail on desktop, "About" tab on mobile) ───────────────

function KarmaPanel({ user }: { user: ProfileUser }) {
  const total = user.postKarma + user.commentKarma;
  return (
    <SectionCard title="Karma" icon={<ArrowBigUp />} description="Earned from upvotes on posts and comments.">
      <p className={cn("mb-3 font-display text-4xl font-bold tabular-nums", total < 0 && "text-danger")}>
        {formatKarma(total)}
      </p>
      <SplitBar
        segments={[
          { label: "Posts", value: user.postKarma, tone: "tint" },
          { label: "Comments", value: user.commentKarma, tone: "event" },
        ]}
      />
    </SectionCard>
  );
}

function ModeratesPanel({ moderates }: { moderates: UserProfileClientProps["moderates"] }) {
  if (moderates.length === 0) return null;
  return (
    <SectionCard title="Moderates" icon={<ShieldCheck />}>
      <ul className="-mx-2 space-y-0.5">
        {moderates.map((m) => (
          <li key={m.name}>
            <Link
              href={`/communities/${m.name}`}
              className="flex items-center gap-3 rounded-control px-2 py-2 transition-colors hover:bg-surface-2"
            >
              <CommunityAvatar name={m.name} size="sm" />
              <span className="min-w-0 flex-1 truncate font-semibold">c/{m.name}</span>
              {m.role === "owner" ? (
                <Chip tone="warning">
                  <Crown /> Owner
                </Chip>
              ) : (
                <Chip tone="tint">Mod</Chip>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

// ─── Tab contents ─────────────────────────────────────────────────────────────

/** A stat tile's number, or a lock when the user hid that list from the viewer (#317). */
const statValue = (count: number | null) =>
  count === null ? <Lock className="size-6" aria-label="Private" /> : formatCount(count);

/**
 * #317: others see "u/name has made their … private." in place of the list;
 * the owner and global moderators see the list with a "Hidden from others" note.
 */
function HiddenSection({
  section,
  username,
  isOwnProfile,
  hidden,
  hiddenFromOthers,
  children,
}: {
  section: ProfileSection;
  username: string;
  isOwnProfile: boolean;
  hidden: ProfileHidden;
  hiddenFromOthers: ProfileHidden;
  children: ReactNode;
}) {
  if (hidden[section]) return <EmptyState icon={<Lock />} title={profileHiddenMessage(username, section)} />;
  return (
    <>
      {hiddenFromOthers[section] && (
        <InlineAlert tone="info" className="mb-3">
          {hiddenFromOthersMessage(isOwnProfile, username)}
        </InlineAlert>
      )}
      {children}
    </>
  );
}

/** The profile owner's comments, each led by their photo (#265). */
function CommentList({ comments, author }: { comments: ProfileComment[]; author: string }) {
  return (
    <ItemList>
      {comments.map((c) => (
        <Item key={c.id} leading={<Avatar name={author} src={c.authorImage} size="sm" />}>
          <ItemMeta className="mt-0">
            <Link href={`/communities/${c.communityName}`} className="font-semibold text-fg-muted hover:text-fg">
              c/{c.communityName}
            </Link>
            <MetaDot />
            <RelativeTime date={c.createdAt} />
          </ItemMeta>
          <Link
            href={commentPath(c.communityName, c.postId, c.postTitle, c.id)}
            className="mt-1 block text-sm font-semibold leading-snug text-fg-muted hover:text-fg hover:underline"
          >
            on “{c.postTitle}”
          </Link>
          <p className="mt-1.5 line-clamp-4 whitespace-pre-wrap break-words text-[15px]">{c.body}</p>
          <ItemMeta>
            <CommentScore comment={c} />
          </ItemMeta>
        </Item>
      ))}
    </ItemList>
  );
}

/** What `FeedMore` needs from a list. */
const moreProps = ({ items, hasMore, isPending, error, added, more }: ReturnType<typeof useInfiniteFeed<{ id: string }>>) => ({
  hasMore,
  isPending,
  error,
  added,
  count: items.length,
  onMore: more,
});

// ─── Page ─────────────────────────────────────────────────────────────────────

export function UserProfileClient({
  user,
  isOwnProfile,
  viewerHasBlocked,
  viewerJoinedIds,
  hidden,
  hiddenFromOthers,
  stats,
  posts: firstPosts,
  comments: firstComments,
  communities,
  moderates,
  badges,
  badgeAdmin = null,
  messaging = null,
}: UserProfileClientProps) {
  const { status } = useSession();
  const isLoggedIn = status === "authenticated";
  const [isReporting, setIsReporting] = useState(false);
  const [tab, setTab] = useTab();
  const isWide = useMediaQuery("(min-width: 1024px)");
  const posts = useInfiniteFeed(`profile:${user.id}:posts`, firstPosts, (cursor) => loadProfilePostsAction(user.username, cursor));
  const comments = useInfiniteFeed(`profile:${user.id}:comments`, firstComments, (cursor) =>
    loadProfileCommentsAction(user.username, cursor)
  );
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const { share, copied } = useShare();

  const name = user.displayName && user.displayName !== user.username ? user.displayName : null;
  const who = isOwnProfile ? "You haven't" : `u/${user.username} hasn't`;
  const hiddenProps = { username: user.username, isOwnProfile, hidden, hiddenFromOthers };

  const tabs: SegmentedOption<Tab>[] = [
    { value: "posts", label: "Posts", icon: FileText, count: stats.posts ?? undefined },
    { value: "comments", label: "Comments", icon: MessageCircle, count: stats.comments ?? undefined },
    { value: "communities", label: "Communities", icon: Users, count: stats.communities ?? undefined },
    // A tab on small screens only: large ones show its panel next to the lists.
    { value: "about", label: "About", icon: Info, className: "lg:hidden" },
  ];

  const rail = (
    <>
      <KarmaPanel user={user} />
      <ModeratesPanel moderates={moderates} />
    </>
  );

  return (
    <CommunityTheme name={user.username} color={null} className="pb-10">
      <AuthPrompt open={showAuthPrompt} onOpenChange={setShowAuthPrompt} />

      <div className="mx-auto w-full max-w-[1080px] md:px-6">
        <Cover src={user.bannerImageUrl} className="md:mt-4 md:rounded-card" />

        {/* ── Identity ── */}
        <header className="px-4 md:px-2">
          {/* Buttons that don't fit beside the photo go below it (#733). */}
          <div className="-mt-10 flex flex-wrap items-end justify-between gap-3 sm:-mt-12">
            <Avatar
              name={user.username}
              src={user.image}
              size="xl"
              className="size-20 text-2xl shadow-float ring-4 ring-canvas sm:size-24 sm:text-3xl"
            />
            <div className="flex flex-wrap gap-2 pb-1">
              {isOwnProfile && (
                <>
                  <Button asChild variant="outline" size="sm">
                    <Link href="/settings/profile">
                      <Settings /> Edit profile
                    </Link>
                  </Button>
                  <Button asChild variant="soft" size="sm">
                    <Link href={COMPOSE_FALLBACK_HREF}>
                      <PenLine /> New post
                    </Link>
                  </Button>
                </>
              )}
              {isLoggedIn && !isOwnProfile && messaging && !viewerHasBlocked && (
                <MessageButton userId={user.id} eligibility={messaging} />
              )}
              {isLoggedIn && !isOwnProfile && (
                <BlockButton userId={user.id} handle={user.username} blocked={viewerHasBlocked} />
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => share({ title: `u/${user.username} on AreSocial`, path: `/u/${user.username}` })}
              >
                {copied ? <Check /> : <Share2 />}
                {/* "Copied" goes over "Share", so the other buttons stay where they are. */}
                <span className="relative">
                  <span className={cn(copied && "invisible")}>Share</span>
                  {copied && <span className="absolute left-1/2 -translate-x-1/2">Copied</span>}
                </span>
              </Button>
              {isLoggedIn && !isOwnProfile && (
                <>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label="More options">
                        <Ellipsis className="size-5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem variant="destructive" onClick={() => setIsReporting(true)}>
                        <Flag /> Report u/{user.username}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <ReportSheet
                    open={isReporting}
                    onOpenChange={setIsReporting}
                    target={{ kind: "user", userId: user.id }}
                    subject={`u/${user.username}`}
                  />
                </>
              )}
            </div>
          </div>

          <h1 className="mt-3 break-words text-3xl font-bold md:text-4xl">{name ?? `u/${user.username}`}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-fg-muted">
            {name && <span className="font-semibold text-tint-text">u/{user.username}</span>}
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="size-4" /> Joined <ViewerDate date={user.createdAt} format={formatMonthYear} />
            </span>
            {isOwnProfile && <Chip tone="tint">That&apos;s you</Chip>}
          </div>
          <ProfileBadges userId={user.id} username={user.username} badges={badges} admin={badgeAdmin} />

          {/* Stats */}
          {/* Karma has its own panel (with the post/comment split), so it isn't repeated here. */}
          <div className="mt-4 grid grid-cols-3 gap-2">
            <StatTile icon={<FileText />} label="Posts" value={statValue(stats.posts)} onClick={() => setTab("posts")} />
            <StatTile
              icon={<MessageCircle />}
              label="Comments"
              value={statValue(stats.comments)}
              onClick={() => setTab("comments")}
            />
            <StatTile
              icon={<Users />}
              label="Communities"
              value={statValue(stats.communities)}
              onClick={() => setTab("communities")}
            />
          </div>
        </header>

        {/* ── Body ── */}
        <div className="mt-6 grid gap-6 px-3 md:px-0 lg:grid-cols-[minmax(0,1fr)_320px]">
          <SectionTabs value={isWide && tab === "about" ? "posts" : tab} onChange={setTab} className="min-w-0">
            <div className="sticky top-below-topbar z-20 -mx-3 mb-4 bg-canvas/90 px-3 py-2 backdrop-blur-xl md:static md:mx-0 md:bg-transparent md:px-0 md:backdrop-blur-none">
              <SectionTabList aria-label="Profile sections" tone="tint" options={tabs} />
            </div>

            <SectionPanel>
              {viewerHasBlocked && tab !== "communities" && (
                <div className={cn(tab === "about" && "max-lg:hidden")}>
                  <BlockedNotice userId={user.id} handle={user.username} />
                </div>
              )}

              {/* On large screens Posts shows in place of About. */}
              {(tab === "posts" || tab === "about") && !viewerHasBlocked && (
                <div className={cn(tab === "about" && "max-lg:hidden")}>
                  <HiddenSection section="posts" {...hiddenProps}>
                    {posts.items.length === 0 ? (
                      <EmptyState
                        icon={<FileText />}
                        title={`${who} posted yet`}
                        description={isOwnProfile ? "Share something with one of your communities." : undefined}
                        action={
                          isOwnProfile ? (
                            <Button asChild>
                              <Link href={COMPOSE_FALLBACK_HREF}>
                                <PenLine /> Write a post
                              </Link>
                            </Button>
                          ) : undefined
                        }
                      />
                    ) : (
                      <div className="space-y-3">
                        {posts.items.map((post, i) => (
                          <PostCard
                            key={post.id}
                            post={post}
                            context="feed"
                            index={i}
                            onGuestAction={() => setShowAuthPrompt(true)}
                          />
                        ))}
                        <FeedMore {...moreProps(posts)} />
                      </div>
                    )}
                  </HiddenSection>
                </div>
              )}

              {tab === "comments" && !viewerHasBlocked && (
                <HiddenSection section="comments" {...hiddenProps}>
                  {comments.items.length === 0 ? (
                    <EmptyState icon={<MessageCircle />} title={`${who} commented yet`} />
                  ) : (
                    <div className="space-y-3">
                      <CommentList comments={comments.items} author={user.username} />
                      <FeedMore
                        {...moreProps(comments)}
                        noun={{ one: "comment", many: "comments" }}
                        skeleton={<ItemListSkeleton rows={2} />}
                      />
                    </div>
                  )}
                </HiddenSection>
              )}

              {tab === "communities" && (
                <HiddenSection section="communities" {...hiddenProps}>
                  {communities.length === 0 ? (
                    <EmptyState
                      icon={<Users />}
                      title={`${who} joined any communities`}
                      action={
                        isOwnProfile ? (
                          <Button asChild>
                            <Link href="/communities">Explore communities</Link>
                          </Button>
                        ) : undefined
                      }
                    />
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {communities.map((c) => (
                        <CommunityCard
                          key={c.id}
                          community={c}
                          isMember={viewerJoinedIds.includes(c.id)}
                          isLoggedIn={isLoggedIn}
                          onGuestAction={() => setShowAuthPrompt(true)}
                        />
                      ))}
                    </div>
                  )}
                </HiddenSection>
              )}

              {tab === "about" && <div className="space-y-4 lg:hidden">{rail}</div>}
            </SectionPanel>
          </SectionTabs>

          <aside className="hidden flex-col gap-4 lg:sticky lg:top-24 lg:flex lg:self-start">{rail}</aside>
        </div>
      </div>
    </CommunityTheme>
  );
}
