"use client";

import { useImperativeHandle, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useComposeRequest } from "@/lib/compose";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Ban,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Crown,
  Flame,
  LogOut,
  MessageCircle,
  Plus,
  ScrollText,
  Settings,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Users,
  Lock,
} from "lucide-react";
import { eventTimeParts } from "@aresocial/shared/event-time";
import { BANNED_MESSAGE } from "@aresocial/shared/restrictions";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CommunityTheme } from "@/components/community/community-theme";
import { CommunityAvatar } from "@/components/community/community-avatar";
import { PostCard, type PostCardData } from "@/components/post/post-card";
import { UserBadge } from "@/components/ui/user-badge";
import type { BadgeDisplay } from "@aresocial/shared/badges";
import { FeedMore } from "@/components/post/feed-more";
import { useInfiniteFeed } from "@/hooks/use-infinite-feed";
import { loadCommunityPostsAction } from "@/actions/feed";
import type { CommunityFlairsResponse, Page } from "@aresocial/shared/api";
import type { FlairOption } from "@aresocial/shared/validations/flair";
import { AuthPrompt } from "@/components/auth/auth-prompt";
import { InviteUserForm } from "@/components/communities/invite-user-form";
import { CreateEventForm } from "@/components/communities/create-event-form";
import { useMembership } from "@/hooks/use-membership";
import { PostEditor, preloadPostEditorProps } from "@/components/post/editor/lazy-post-editor";
import { useDiscardSheet } from "@/hooks/use-discard-sheet";
import { usePostComposer } from "@/hooks/use-post-composer";
import { useSend } from "@/hooks/use-send";
import { ComposerFlairPicker } from "@/components/flairs/composer-flair-picker";
import { FlairFilter } from "@/components/flairs/flair-filter";
import { rsvpEventAction } from "@/actions/events";
import { callAction } from "@/lib/call-action";
import type { Dated } from "@/lib/dated";
import { announceRsvp } from "@/components/post/event-ticket";
import { CONTINUE_DRAFT_LABEL } from "@/lib/post-draft";
import { draftPlace } from "@/lib/unsent-drafts";
import { cn, slugify } from "@/lib/utils";
import { formatCount, formatMonthYear } from "@/lib/format";
import { SectionCard } from "@/components/ui/section-card";
import { CommunityRulesCard } from "@/components/community/community-rules";
import { StatTile } from "@/components/ui/stat-tile";
import { Cover } from "@/components/ui/cover";
import { ActionAlert, InlineAlert } from "@/components/ui/inline-alert";

// ─── Types ────────────────────────────────────────────────────────────────────

type Rule = {
  id: string;
  title: string;
  description: string | null;
  displayOrder: number;
};

type CommunityPost = Omit<PostCardData, "communityName"> & Dated;

type Moderator = {
  userId: string;
  handle: string;
  image: string | null;
  /** University staff title (#138). */
  badge?: BadgeDisplay | null;
};

type CommunityEvent = {
  id: string;
  title: string;
  description: string | null;
  startTime: string;
  endTime: string;
  postId: string | null;
  participantCount: number;
  isParticipating: boolean;
};

type CommunityInfo = {
  id: string;
  name: string;
  description: string | null;
  isNsfw: boolean;
  ownerId: string;
  memberCount: number;
  rules: Rule[];
  createdAt: string;
  /** Closed communities (#196) are read-only. */
  isClosed: boolean;
  /** Active flairs (#320): the feed filter and the composer's choices. */
  flairs: FlairOption[];
  flairRequired: boolean;
};

type CommunityPageClientProps = {
  community: CommunityInfo;
  /** The first batch for `currentSort`; the rest loads as the reader scrolls (#167). */
  feed: Page<CommunityPost>;
  moderators: Moderator[];
  events: CommunityEvent[];
  isMember: boolean;
  /** Banned here (#401): shown where Join would be. */
  isBanned: boolean;
  canManageSettings: boolean;
  canManagePosts: boolean;
  hasModerationAccess: boolean;
  currentSort: string;
  /** `?flair=`: the flair the feed shows (#320), or null for every post. */
  currentFlair: string | null;
  currentUserId: string | null;
};


// ─── Shared bits ──────────────────────────────────────────────────────────────

// ─── Header ───────────────────────────────────────────────────────────────────

function MembershipActions({
  community,
  memberState,
  isBanned,
  isPending,
  isOwner,
  canManageSettings,
  hasModerationAccess,
  onJoinLeave,
  onGuestAction,
  className,
}: {
  community: CommunityInfo;
  memberState: boolean;
  isBanned: boolean;
  isPending: boolean;
  isOwner: boolean;
  canManageSettings: boolean;
  hasModerationAccess: boolean;
  onJoinLeave: () => void;
  onGuestAction: () => void;
  className?: string;
}) {
  const { status } = useSession();

  let membership: React.ReactNode;
  if (status !== "authenticated") {
    membership = (
      <Button className="flex-1 sm:flex-none" onClick={onGuestAction}>
        <Plus /> Join
      </Button>
    );
  } else if (isOwner) {
    membership = (
      <Chip tone="solid" size="md" className="h-11 px-4">
        <Crown /> Owner
      </Chip>
    );
  } else if (memberState) {
    membership = (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="soft" className="flex-1 sm:flex-none" disabled={isPending}>
            <Check /> Joined <ChevronDown className="opacity-70" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem variant="destructive" onClick={onJoinLeave}>
            <LogOut /> Leave c/{community.name}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  } else if (community.isClosed) {
    membership = (
      <Chip size="md" className="h-11 px-4">
        <Lock /> Closed
      </Chip>
    );
  } else if (isBanned) {
    membership = (
      <Chip tone="danger" size="md" className="h-11 px-4">
        <Ban /> Banned
      </Chip>
    );
  } else {
    membership = (
      <Button className="flex-1 sm:flex-none" onClick={onJoinLeave} disabled={isPending}>
        <Plus /> Join
      </Button>
    );
  }

  return (
    <div className={cn("flex items-center gap-2", className)}>
      {membership}
      {hasModerationAccess && (
        <Button variant="outline" size="icon" asChild>
          <Link
            href={`/communities/${community.name}/moderation`}
            aria-label="Moderation panel"
            title="Moderation panel"
          >
            <ShieldCheck className="size-5" />
          </Link>
        </Button>
      )}
      {canManageSettings && (
        <Button variant="outline" size="icon" asChild>
          <Link
            href={`/communities/${community.name}/settings`}
            aria-label="Community settings"
            title="Community settings"
          >
            <Settings className="size-5" />
          </Link>
        </Button>
      )}
    </div>
  );
}

// ─── Composer ─────────────────────────────────────────────────────────────────

type ComposerHandle = { open: () => void };

function CommunityComposer({
  communityId,
  communityName,
  flairs,
  ref,
}: {
  communityId: string;
  communityName: string;
  /** This community's flairs (#320), already on the page. */
  flairs: CommunityFlairsResponse;
  ref?: React.Ref<ComposerHandle>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const promptRef = useRef<HTMLButtonElement>(null);
  const { data: session } = useSession();
  const [isExpanded, setIsExpanded] = useState(false);
  const composer = usePostComposer(draftPlace.community(communityId), {
    into: { id: communityId, name: communityName },
    initialFlairs: flairs,
  });
  const { isPending, canSubmit, status } = composer;
  const close = () => {
    setIsExpanded(false);
    composer.reset();
  };
  const discard = useDiscardSheet({
    kind: composer.saved ? "edit" : "post",
    onDiscard: close,
    focusText: () => composer.editorRef.current?.focus(),
    focusAfterDiscard: () => promptRef.current?.focus(),
  });

  const handle = session?.user?.username || session?.user?.name || "you";
  const statusBlock = (
    <>
      {composer.notice && <InlineAlert>{composer.notice}</InlineAlert>}
      <ActionAlert message={status} />
    </>
  );

  // Lets the global + button open this composer.
  useImperativeHandle(ref, () => ({
    open() {
      // Focus the title at once: later, it would take the focus from where the reader went next (#420).
      flushSync(() => setIsExpanded(true));
      composer.editorRef.current?.focus();
      containerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    },
  }));

  return (
    <div
      ref={containerRef}
      className={cn(
        "scroll-mt-24 rounded-card border bg-surface p-3 shadow-card transition-[border-color,box-shadow] duration-200",
        isExpanded ? "border-tint-line ring-4 ring-tint-softer" : "border-line"
      )}
    >
      {!isExpanded ? (
        <>
          <button
            ref={promptRef}
            type="button"
            onClick={() => setIsExpanded(true)}
            {...preloadPostEditorProps}
            className="flex w-full items-center gap-3 text-left"
          >
            <Avatar name={handle} src={session?.user?.image} size="md" />
            <span className="flex h-11 flex-1 items-center truncate rounded-chip bg-surface-2 px-4 text-[15px] text-fg-subtle transition-colors hover:bg-surface-3">
              {composer.isEmpty ? `Share something with c/${communityName}` : CONTINUE_DRAFT_LABEL}
            </span>
          </button>
          {status?.type === "success" && <div className="pt-3">{statusBlock}</div>}
        </>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            composer.submit(() => setIsExpanded(false));
          }}
        >
          <PostEditor
            key={composer.editorKey}
            initial={composer.draft}
            handleRef={composer.editorRef}
            autoFocus
            onChange={composer.setDraft}
            disabled={isPending}
          />
          <ComposerFlairPicker composer={composer} />
          {statusBlock}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={isPending}
              onClick={() => (composer.unsaved ? discard.ask() : close())}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={!canSubmit}>
              {composer.submitLabel}
            </Button>
          </div>
        </form>
      )}
      {discard.sheet}
    </div>
  );
}

// ─── Sort tabs ────────────────────────────────────────────────────────────────

type SortKey = "new" | "top" | "controversial";

const SORT_OPTIONS = [
  { value: "new" as const, label: "New", icon: Clock3 },
  { value: "top" as const, label: "Top", icon: TrendingUp },
  { value: "controversial" as const, label: "Controversial", icon: Flame },
];

function SortTabs({ currentSort, currentFlair }: { currentSort: string; currentFlair: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const flair = currentFlair ? `&flair=${encodeURIComponent(currentFlair)}` : "";
  const value = (["new", "top", "controversial"].includes(currentSort) ? currentSort : "new") as SortKey;

  return (
    <SegmentedControl
      aria-label="Sort posts"
      options={SORT_OPTIONS}
      value={value}
      onChange={(key) => router.push(`${pathname}?sort=${key}${flair}`, { scroll: false })}
    />
  );
}

// ─── Events panel ─────────────────────────────────────────────────────────────

function EventsPanel({
  events: initialEvents,
  canManagePosts,
  communityId,
  communityName,
  currentUserId,
  onGuestAction,
  isClosed,
}: {
  events: CommunityEvent[];
  isClosed: boolean;
  canManagePosts: boolean;
  communityId: string;
  communityName: string;
  currentUserId: string | null;
  onGuestAction: () => void;
}) {
  const [events, setEvents] = useState(initialEvents);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [isPending, send] = useSend();

  function handleRsvp(eventId: string) {
    if (!currentUserId) {
      onGuestAction();
      return;
    }

    const prev = events.find((e) => e.id === eventId);
    if (!prev) return;
    const going = !prev.isParticipating;
    const show = (isParticipating: boolean, participantCount: number) =>
      setEvents((es) => es.map((e) => (e.id === eventId ? { ...e, isParticipating, participantCount } : e)));
    show(going, prev.participantCount + (going ? 1 : -1));

    send(async () => {
      const result = await callAction(() => rsvpEventAction(eventId, communityName, going));
      if ("error" in result) show(prev.isParticipating, prev.participantCount);
      else show(result.going, result.participantCount);
      announceRsvp(result);
    });
  }

  // Closed: no new events or RSVPs (#196).
  const canSchedule = canManagePosts && !isClosed;
  if (events.length === 0 && !canSchedule) return null;

  return (
    <SectionCard
      title="Upcoming events"
      icon={<CalendarDays />}
      iconTone="event"
      action={
        canSchedule ? (
          <Button size="xs" variant={showCreateForm ? "ghost" : "soft"} onClick={() => setShowCreateForm((v) => !v)}>
            {showCreateForm ? "Cancel" : (<><Plus /> Schedule</>)}
          </Button>
        ) : null
      }
    >
      {showCreateForm && canSchedule && (
        <div className="mb-4 rounded-card bg-surface-2 p-4">
          <CreateEventForm
            communityId={communityId}
            communityName={communityName}
            onSuccess={() => setShowCreateForm(false)}
            onCancel={() => setShowCreateForm(false)}
          />
        </div>
      )}

      {events.length === 0 ? (
        <p className="text-sm text-fg-muted">No upcoming events yet.</p>
      ) : (
        <ul className="-mx-2 space-y-1">
          {events.map((event) => {
            const start = eventTimeParts(event.startTime);
            const href = event.postId
              ? `/communities/${communityName}/comments/${event.postId}/${slugify(event.title)}`
              : null;
            const info = (
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-sm font-semibold">{event.title}</span>
                <span className="mt-0.5 block text-xs text-fg-muted">
                  {start.time} · {event.participantCount} going
                </span>
              </span>
            );

            return (
              <li key={event.id} className="flex items-center gap-3 rounded-[0.9rem] p-2 transition-colors hover:bg-surface-2">
                <span className="flex w-11 shrink-0 flex-col items-center rounded-[0.7rem] bg-event py-1 leading-none text-event-fg">
                  <span className="text-[10px] font-bold uppercase">
                    {start.month}
                  </span>
                  <span className="font-display text-lg font-extrabold">
                    {start.day}
                  </span>
                </span>
                {href ? (
                  <Link href={href} className="min-w-0 flex-1">
                    {info}
                  </Link>
                ) : (
                  info
                )}
                {!isClosed && (
                  <Button
                    size="xs"
                    variant={event.isParticipating ? "outline" : "event"}
                    onClick={() => handleRsvp(event.id)}
                    disabled={isPending}
                    aria-pressed={event.isParticipating}
                  >
                    {event.isParticipating ? <Check /> : null}
                    {event.isParticipating ? "Going" : "RSVP"}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}

// ─── About column ─────────────────────────────────────────────────────────────

function AboutColumn({
  community,
  moderators,
  events,
  canManagePosts,
  canInvite,
  currentUserId,
  onGuestAction,
}: {
  community: CommunityInfo;
  moderators: Moderator[];
  events: CommunityEvent[];
  canManagePosts: boolean;
  canInvite: boolean;
  currentUserId: string | null;
  onGuestAction: () => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <SectionCard title={`About c/${community.name}`}>
        {community.description && (
          <p className="mb-4 text-[15px] leading-relaxed text-fg-muted">{community.description}</p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <StatTile tone="tint" label="Members" value={formatCount(community.memberCount)} />
          <StatTile label="Created" value={<span className="text-base">{formatMonthYear(community.createdAt)}</span>} />
        </div>
      </SectionCard>

      <EventsPanel
        events={events}
        canManagePosts={canManagePosts}
        communityId={community.id}
        communityName={community.name}
        currentUserId={currentUserId}
        onGuestAction={onGuestAction}
        isClosed={community.isClosed}
      />

      <CommunityRulesCard rules={community.rules} />

      {moderators.length > 0 && (
        <SectionCard title="Moderators" icon={<ShieldCheck />}>
          <ul className="-mx-2 space-y-0.5">
            {moderators.map((mod) => (
              <li key={mod.userId} className="flex items-center gap-2 rounded-[0.9rem] pr-2 transition-colors hover:bg-surface-2">
                <Link
                  href={`/u/${mod.handle}`}
                  className="flex min-w-0 flex-1 items-center gap-3 p-2 text-sm font-semibold"
                >
                  <Avatar name={mod.handle} src={mod.image} size="sm" />
                  <span className="truncate">u/{mod.handle}</span>
                </Link>
                {mod.badge && <UserBadge badge={mod.badge} />}
                {mod.userId === community.ownerId && (
                  <Chip tone="tint">
                    <Crown /> Owner
                  </Chip>
                )}
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      {canInvite && (
        <section className="rounded-card border border-line bg-surface p-5 shadow-card">
          <InviteUserForm communityId={community.id} communityName={community.name} />
        </section>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export function CommunityPageClient({
  community,
  feed,
  moderators,
  events,
  isMember,
  isBanned,
  canManageSettings,
  canManagePosts,
  hasModerationAccess,
  currentSort,
  currentFlair,
  currentUserId,
}: CommunityPageClientProps) {
  const { data: session } = useSession();
  const membership = useMembership(community, isMember);
  const memberState = membership.isMember;
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [mobileTab, setMobileTab] = useState<"posts" | "about">("posts");
  const list = useInfiniteFeed(`community:${community.id}:${currentSort}:${currentFlair ?? ""}`, feed, (cursor) =>
    loadCommunityPostsAction(community.id, currentSort, cursor, currentFlair)
  );
  const posts = list.items;

  const isLoggedIn = !!session?.user;
  const isOwner = session?.user?.id === community.ownerId;
  const openAuthPrompt = () => setShowAuthPrompt(true);
  const composerRef = useRef<ComposerHandle>(null);
  const joinCalloutRef = useRef<HTMLDivElement>(null);
  const [highlightJoin, setHighlightJoin] = useState(false);

  // The global + button posts into this community.
  useComposeRequest(() => {
    // Shown before it opens: a hidden composer can't take the focus.
    flushSync(() => setMobileTab("posts"));
    if (community.isClosed) return;
    if (!isLoggedIn) {
      openAuthPrompt();
      return;
    }
    if (!memberState) {
      // Can't post before joining — point at the Join box, or the ban notice in its place.
      setTimeout(() => joinCalloutRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
      setHighlightJoin(true);
      setTimeout(() => setHighlightJoin(false), 1600);
      return;
    }
    composerRef.current?.open();
  });

  const handleJoinLeave = membership.toggle;
  const isPending = membership.isPending;

  const membershipProps = {
    community,
    memberState,
    isBanned,
    isPending,
    isOwner,
    canManageSettings,
    hasModerationAccess,
    onJoinLeave: handleJoinLeave,
    onGuestAction: openAuthPrompt,
  };

  const aboutColumn = (
    <AboutColumn
      community={community}
      moderators={moderators}
      events={events}
      canManagePosts={canManagePosts}
      canInvite={isLoggedIn && memberState && !community.isClosed}
      currentUserId={currentUserId}
      onGuestAction={openAuthPrompt}
    />
  );

  return (
    // TODO: pass the moderator-chosen colour here once Community has a colour field.
    <CommunityTheme name={community.name} color={null} className="min-h-full">
      <AuthPrompt open={showAuthPrompt} onOpenChange={setShowAuthPrompt} />

      <div className="mx-auto w-full max-w-[1080px] md:px-6">
        <Cover className="md:mt-4 md:rounded-card" />

        {/* ── Identity ── */}
        <header className="px-4 md:px-2">
          <div className="-mt-10 flex items-end gap-4 sm:-mt-12">
            <CommunityAvatar
              name={community.name}
              size="xl"
              className="size-20 text-2xl shadow-float ring-4 ring-canvas sm:size-24 sm:text-3xl"
            />
            <MembershipActions {...membershipProps} className="ml-auto hidden pb-1 sm:flex" />
          </div>

          <h1 className="mt-3 break-words text-3xl font-bold md:text-4xl">c/{community.name}</h1>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Chip tone="tint">
              <Users /> {formatCount(community.memberCount)}{" "}
              {community.memberCount === 1 ? "member" : "members"}
            </Chip>
            {events.length > 0 && (
              <Chip tone="event">
                <CalendarDays /> {events.length} upcoming
              </Chip>
            )}
            {community.isNsfw && (
              <Chip tone="danger">
                <ShieldAlert /> NSFW
              </Chip>
            )}
          </div>

          {community.description && (
            <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-fg-muted">
              {community.description}
            </p>
          )}

          <MembershipActions {...membershipProps} className="mt-4 sm:hidden" />

          {community.isClosed && (
            <p
              role="status"
              className="mt-4 flex items-start gap-2 rounded-card border border-line bg-surface-2 p-4 text-sm font-medium text-fg-muted"
            >
              <Lock className="mt-0.5 size-4 shrink-0" />
              This community is closed. You can still read its posts, but nothing new can be added.
            </p>
          )}

        </header>

        {/* ── Mobile: Posts / About switch ── */}
        <div className="mt-5 px-3 lg:hidden">
          <SegmentedControl
            aria-label="Community sections"
            value={mobileTab}
            onChange={setMobileTab}
            options={[
              { value: "posts", label: "Posts", icon: MessageCircle },
              { value: "about", label: "About", icon: ScrollText },
            ]}
          />
        </div>

        {/* ── Content ── */}
        <div className="grid grid-cols-1 gap-6 px-3 pt-4 sm:px-4 md:px-0 lg:grid-cols-[minmax(0,1fr)_320px] lg:pt-6">
          <div className={cn("flex min-w-0 flex-col gap-4", mobileTab !== "posts" && "max-lg:hidden")}>
            <SortTabs currentSort={currentSort} currentFlair={currentFlair} />
            <FlairFilter flairs={community.flairs} current={currentFlair} sort={currentSort} />

            {community.isClosed ? null : isLoggedIn && memberState ? (
              <CommunityComposer
                ref={composerRef}
                communityId={community.id}
                communityName={community.name}
                flairs={{ flairs: community.flairs, required: community.flairRequired }}
              />
            ) : isBanned ? (
              <div
                ref={joinCalloutRef}
                role="status"
                className={cn(
                  "flex items-start gap-2 rounded-card border border-line bg-surface-2 p-4 text-sm font-medium text-fg-muted transition-shadow duration-300",
                  highlightJoin && "ring-4 ring-tint"
                )}
              >
                <Ban className="mt-0.5 size-4 shrink-0" />
                {BANNED_MESSAGE}
              </div>
            ) : (
              <div
                ref={joinCalloutRef}
                className={cn(
                  "flex items-center gap-3 rounded-card border border-tint-line bg-tint-softer p-4 transition-shadow duration-300",
                  highlightJoin && "ring-4 ring-tint"
                )}
              >
                <CommunityAvatar name={community.name} size="md" />
                <p className="flex-1 text-sm font-medium">
                  {isLoggedIn ? `Join c/${community.name} to start posting.` : "Log in to post, vote and RSVP."}
                </p>
                <Button
                  size="sm"
                  onClick={isLoggedIn ? handleJoinLeave : openAuthPrompt}
                  disabled={isPending}
                >
                  {isLoggedIn ? "Join" : "Log in"}
                </Button>
              </div>
            )}

            {posts.length > 0 ? (
              posts.map((post, i) => (
                <PostCard
                  key={post.id}
                  post={{ ...post, communityName: community.name }}
                  context="community"
                  index={i}
                  onGuestAction={openAuthPrompt}
                  onDeleted={() => list.remove(post.id)}
                />
              ))
            ) : (
              <EmptyState
                icon={<MessageCircle />}
                title={currentFlair ? "No posts with this flair" : "No posts yet"}
                description={
                  currentFlair
                    ? "Try another flair, or show every post."
                    : `Be the first to share something with c/${community.name}.`
                }
              />
            )}
            <FeedMore
              hasMore={list.hasMore}
              isPending={list.isPending}
              error={list.error}
              added={list.added}
              count={posts.length}
              onMore={list.more}
            />
          </div>

          <aside className={cn("min-w-0", mobileTab !== "about" && "max-lg:hidden")}>
            <div className="lg:sticky lg:top-24">{aboutColumn}</div>
          </aside>
        </div>
      </div>
    </CommunityTheme>
  );
}
