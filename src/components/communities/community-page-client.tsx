"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import {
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
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { AuthPrompt } from "@/components/auth/auth-prompt";
import { InviteUserForm } from "@/components/communities/invite-user-form";
import { CreateEventForm } from "@/components/communities/create-event-form";
import { joinCommunityAction, leaveCommunityAction } from "@/actions/communities";
import { createPostAction } from "@/actions/posts";
import { rsvpEventAction } from "@/actions/events";
import { cn, slugify } from "@/lib/utils";
import { formatCount } from "@/lib/format";

// ─── Types ────────────────────────────────────────────────────────────────────

type Rule = {
  id: string;
  title: string;
  description: string | null;
  displayOrder: number;
};

type CommunityPost = Omit<PostCardData, "communityName">;

type Moderator = {
  userId: string;
  handle: string;
  image: string | null;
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
};

type CommunityPageClientProps = {
  community: CommunityInfo;
  posts: CommunityPost[];
  moderators: Moderator[];
  events: CommunityEvent[];
  isMember: boolean;
  canManageSettings: boolean;
  canManagePosts: boolean;
  hasModerationAccess: boolean;
  currentSort: string;
  currentUserId: string | null;
};

const MONTH_YEAR = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });
const SHORT_MONTH = new Intl.DateTimeFormat("en", { month: "short" });
const TIME = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" });

// ─── Shared bits ──────────────────────────────────────────────────────────────

function Panel({
  title,
  icon,
  action,
  children,
  className,
}: {
  title: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-card border border-line bg-surface p-5 shadow-card", className)}>
      <div className="mb-4 flex items-center gap-2.5">
        {icon && (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-[0.7rem] [&_svg]:size-4">
            {icon}
          </span>
        )}
        <h2 className="flex-1 text-lg font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

// ─── Header ───────────────────────────────────────────────────────────────────

function CommunityBanner() {
  return (
    <div className="relative h-32 overflow-hidden sm:h-44 md:mt-4 md:rounded-card">
      <div className="absolute inset-0 bg-tint" />
      <div className="absolute inset-0 bg-[linear-gradient(135deg,color-mix(in_oklab,white_32%,transparent),transparent_50%,color-mix(in_oklab,black_28%,transparent))]" />
      <div className="absolute inset-0 opacity-20 [background-image:radial-gradient(circle,white_1.5px,transparent_1.7px)] [background-size:18px_18px]" />
      <span aria-hidden className="absolute -right-10 -top-14 size-48 rounded-full bg-white/15" />
      <span aria-hidden className="absolute -bottom-16 left-1/3 size-40 rounded-full bg-black/10" />
      <span aria-hidden className="absolute bottom-6 right-[18%] size-9 rounded-full bg-brand-zest shadow-float ring-4 ring-black/10" />
      <span aria-hidden className="absolute right-[30%] top-6 size-4 rounded-full bg-white/70" />
    </div>
  );
}

function MembershipActions({
  community,
  memberState,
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

function CommunityComposer({ communityId, communityName }: { communityId: string; communityName: string }) {
  const { data: session } = useSession();
  const [isExpanded, setIsExpanded] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [status, setStatus] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [isPending, startPostTransition] = useTransition();

  const handle = session?.user?.username || session?.user?.name || "you";

  function handleSubmit() {
    if (title.trim().length < 3) {
      setStatus({ type: "error", text: "Give your post a title (at least 3 characters)." });
      return;
    }
    setStatus(null);
    startPostTransition(async () => {
      const fd = new FormData();
      fd.set("title", title.trim());
      fd.set("body", body.trim());
      fd.set("communityId", communityId);
      const result = await createPostAction({}, fd);
      if (result.error) {
        setStatus({ type: "error", text: result.error });
        return;
      }
      setTitle("");
      setBody("");
      setIsExpanded(false);
      setStatus({ type: "success", text: result.success ?? "Post published." });
      setTimeout(() => setStatus(null), 3000);
    });
  }

  const statusBlock = status ? (
    <p
      role={status.type === "error" ? "alert" : "status"}
      className={cn(
        "rounded-control px-3 py-2 text-sm font-medium",
        status.type === "error" ? "bg-danger-soft text-danger" : "bg-success-soft text-success"
      )}
    >
      {status.text}
    </p>
  ) : null;

  return (
    <div
      className={cn(
        "rounded-card border bg-surface p-3 shadow-card transition-[border-color,box-shadow] duration-200",
        isExpanded ? "border-tint-line ring-4 ring-tint-softer" : "border-line"
      )}
    >
      {!isExpanded ? (
        <>
          <button
            type="button"
            onClick={() => setIsExpanded(true)}
            className="flex w-full items-center gap-3 text-left"
          >
            <Avatar name={handle} src={session?.user?.image} size="md" />
            <span className="flex h-11 flex-1 items-center truncate rounded-chip bg-surface-2 px-4 text-[15px] text-fg-subtle transition-colors hover:bg-surface-3">
              Share something with c/{communityName}
            </span>
          </button>
          {status?.type === "success" && <div className="pt-3">{statusBlock}</div>}
        </>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit();
          }}
        >
          <Input
            autoFocus
            placeholder="Title"
            aria-label="Post title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            disabled={isPending}
          />
          <Textarea
            placeholder="Say more (optional, markdown supported)"
            aria-label="Post body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={2000}
            rows={4}
            disabled={isPending}
          />
          {statusBlock}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={isPending}
              onClick={() => {
                setIsExpanded(false);
                setTitle("");
                setBody("");
                setStatus(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isPending || title.trim().length < 3}>
              {isPending ? "Posting…" : "Post"}
            </Button>
          </div>
        </form>
      )}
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

function SortTabs({ currentSort }: { currentSort: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const value = (["new", "top", "controversial"].includes(currentSort) ? currentSort : "new") as SortKey;

  return (
    <SegmentedControl
      aria-label="Sort posts"
      options={SORT_OPTIONS}
      value={value}
      onChange={(key) => router.push(`${pathname}?sort=${key}`, { scroll: false })}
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
}: {
  events: CommunityEvent[];
  canManagePosts: boolean;
  communityId: string;
  communityName: string;
  currentUserId: string | null;
  onGuestAction: () => void;
}) {
  const [events, setEvents] = useState(initialEvents);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleRsvp(eventId: string) {
    if (!currentUserId) {
      onGuestAction();
      return;
    }

    const prev = events;
    setEvents((es) =>
      es.map((e) =>
        e.id === eventId
          ? {
              ...e,
              isParticipating: !e.isParticipating,
              participantCount: e.isParticipating ? e.participantCount - 1 : e.participantCount + 1,
            }
          : e
      )
    );

    startTransition(async () => {
      const result = await rsvpEventAction(eventId, communityName);
      if (result.error) setEvents(prev);
    });
  }

  if (events.length === 0 && !canManagePosts) return null;

  return (
    <Panel
      title="Upcoming events"
      icon={<CalendarDays className="text-event-fg" />}
      action={
        canManagePosts ? (
          <Button size="xs" variant={showCreateForm ? "ghost" : "soft"} onClick={() => setShowCreateForm((v) => !v)}>
            {showCreateForm ? "Cancel" : (<><Plus /> Schedule</>)}
          </Button>
        ) : null
      }
      className="[&>div:first-child>span]:bg-event"
    >
      {showCreateForm && (
        <div className="mb-4 rounded-[1rem] bg-surface-2 p-4">
          <CreateEventForm
            communityId={communityId}
            communityName={communityName}
            onSuccess={() => setShowCreateForm(false)}
          />
        </div>
      )}

      {events.length === 0 ? (
        <p className="text-sm text-fg-muted">No upcoming events yet.</p>
      ) : (
        <ul className="-mx-2 space-y-1">
          {events.map((event) => {
            const start = new Date(event.startTime);
            const href = event.postId
              ? `/communities/${communityName}/comments/${event.postId}/${slugify(event.title)}`
              : null;
            const info = (
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-sm font-semibold">{event.title}</span>
                <span className="mt-0.5 block text-xs text-fg-muted" suppressHydrationWarning>
                  {TIME.format(start)} · {event.participantCount} going
                </span>
              </span>
            );

            return (
              <li key={event.id} className="flex items-center gap-3 rounded-[0.9rem] p-2 transition-colors hover:bg-surface-2">
                <span className="flex w-11 shrink-0 flex-col items-center rounded-[0.7rem] bg-event py-1 leading-none text-event-fg">
                  <span className="text-[10px] font-bold uppercase" suppressHydrationWarning>
                    {SHORT_MONTH.format(start)}
                  </span>
                  <span className="font-display text-lg font-extrabold" suppressHydrationWarning>
                    {start.getDate()}
                  </span>
                </span>
                {href ? (
                  <Link href={href} className="min-w-0 flex-1">
                    {info}
                  </Link>
                ) : (
                  info
                )}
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
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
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
      <Panel title={`About c/${community.name}`}>
        {community.description && (
          <p className="mb-4 text-[15px] leading-relaxed text-fg-muted">{community.description}</p>
        )}
        <dl className="grid grid-cols-2 gap-3">
          <div className="rounded-[1rem] bg-tint-soft p-3">
            <dt className="text-xs font-semibold text-tint-text">Members</dt>
            <dd className="font-display text-2xl font-bold">{formatCount(community.memberCount)}</dd>
          </div>
          <div className="rounded-[1rem] bg-surface-2 p-3">
            <dt className="text-xs font-semibold text-fg-muted">Created</dt>
            <dd className="font-display text-base font-bold leading-8" suppressHydrationWarning>
              {MONTH_YEAR.format(new Date(community.createdAt))}
            </dd>
          </div>
        </dl>
      </Panel>

      <EventsPanel
        events={events}
        canManagePosts={canManagePosts}
        communityId={community.id}
        communityName={community.name}
        currentUserId={currentUserId}
        onGuestAction={onGuestAction}
      />

      {community.rules.length > 0 && (
        <Panel title="Rules" icon={<ScrollText className="text-tint-text" />} className="[&>div:first-child>span]:bg-tint-soft">
          <ol className="-mx-2 space-y-1">
            {community.rules.map((rule, index) => (
              <li key={rule.id}>
                <details className="group rounded-[0.9rem] open:bg-surface-2">
                  <summary className="flex cursor-pointer list-none items-center gap-3 rounded-[0.9rem] p-2 text-sm font-semibold transition-colors hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-tint-soft font-display text-sm font-bold text-tint-text">
                      {index + 1}
                    </span>
                    <span className="flex-1">{rule.title}</span>
                    {rule.description && (
                      <ChevronDown className="size-4 text-fg-subtle transition-transform group-open:rotate-180" />
                    )}
                  </summary>
                  {rule.description && (
                    <p className="px-2 pb-3 pl-12 text-sm leading-relaxed text-fg-muted">{rule.description}</p>
                  )}
                </details>
              </li>
            ))}
          </ol>
        </Panel>
      )}

      {moderators.length > 0 && (
        <Panel title="Moderators" icon={<ShieldCheck className="text-tint-text" />} className="[&>div:first-child>span]:bg-tint-soft">
          <ul className="-mx-2 space-y-0.5">
            {moderators.map((mod) => (
              <li key={mod.userId}>
                <Link
                  href={`/u/${mod.handle}`}
                  className="flex items-center gap-3 rounded-[0.9rem] p-2 text-sm font-semibold transition-colors hover:bg-surface-2"
                >
                  <Avatar name={mod.handle} src={mod.image} size="sm" />
                  <span className="flex-1 truncate">u/{mod.handle}</span>
                  {mod.userId === community.ownerId && (
                    <Chip tone="tint">
                      <Crown /> Owner
                    </Chip>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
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
  posts,
  moderators,
  events,
  isMember,
  canManageSettings,
  canManagePosts,
  hasModerationAccess,
  currentSort,
  currentUserId,
}: CommunityPageClientProps) {
  const { data: session } = useSession();
  const [memberState, setMemberState] = useState(isMember);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [mobileTab, setMobileTab] = useState<"posts" | "about">("posts");
  const [isPending, startTransition] = useTransition();

  const isLoggedIn = !!session?.user;
  const isOwner = session?.user?.id === community.ownerId;
  const openAuthPrompt = () => setShowAuthPrompt(true);

  function handleJoinLeave() {
    const joining = !memberState;
    setMemberState(joining);
    setActionMessage(null);

    startTransition(async () => {
      const result = joining
        ? await joinCommunityAction(community.id, community.name)
        : await leaveCommunityAction(community.id, community.name);

      if (result.error) {
        setMemberState(!joining);
        setActionMessage(result.error);
      }
    });
  }

  const membershipProps = {
    community,
    memberState,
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
      canInvite={isLoggedIn && memberState}
      currentUserId={currentUserId}
      onGuestAction={openAuthPrompt}
    />
  );

  return (
    // TODO: pass the moderator-chosen colour here once Community has a colour field.
    <CommunityTheme name={community.name} color={null} className="min-h-full">
      <AuthPrompt open={showAuthPrompt} onOpenChange={setShowAuthPrompt} />

      <div className="mx-auto w-full max-w-[1080px] md:px-6">
        <CommunityBanner />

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

          {actionMessage && (
            <p role="alert" className="mt-3 rounded-control bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
              {actionMessage}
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
            <SortTabs currentSort={currentSort} />

            {isLoggedIn && memberState ? (
              <CommunityComposer communityId={community.id} communityName={community.name} />
            ) : (
              <div className="flex items-center gap-3 rounded-card border border-tint-line bg-tint-softer p-4">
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
                />
              ))
            ) : (
              <EmptyState
                icon={<MessageCircle />}
                title="No posts yet"
                description={`Be the first to share something with c/${community.name}.`}
              />
            )}
          </div>

          <aside className={cn("min-w-0", mobileTab !== "about" && "max-lg:hidden")}>
            <div className="lg:sticky lg:top-24">{aboutColumn}</div>
          </aside>
        </div>
      </div>
    </CommunityTheme>
  );
}
