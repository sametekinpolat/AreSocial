"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import { useComposeRequest } from "@/lib/compose";
import { ActionAlert, InlineAlert } from "@/components/ui/inline-alert";
import {
  CalendarDays,
  Check,
  ChevronsUpDown,
  Clock3,
  Flame,
  PenLine,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CommunityAvatar } from "@/components/community/community-avatar";
import { PostCard, type PostCardData } from "@/components/post/post-card";
import { PostEditor } from "@/components/post/editor/post-editor";
import { FeedMore } from "@/components/post/feed-more";
import { FeedSkeleton } from "@/components/loading/skeletons";
import { LoadingRegion } from "@/components/ui/skeleton";
import { usePostComposer } from "@/hooks/use-post-composer";
import { ComposerFlairPicker } from "@/components/flairs/composer-flair-picker";
import { useInfiniteFeed } from "@/hooks/use-infinite-feed";
import type { Dated } from "@/lib/dated";
import { loadHomeFeedAction } from "@/actions/feed";
import type { Page } from "@aresocial/shared/api";
import { eventTimeParts } from "@aresocial/shared/event-time";
import { HOME_FEED_TABS } from "@aresocial/shared/home-feed";
import { HOME_FEED_SORTS, type HomeFeedSort } from "@aresocial/shared/validations/api";
import { cn, slugify } from "@/lib/utils";

type JoinedCommunity = { id: string; name: string };

type FeedPost = PostCardData & Dated & { authorName: string };

/* ── Community picker ───────────────────────────────────────────────────── */
function CommunityPicker({
  communities,
  selected,
  onSelect,
  block = false,
  disabled,
}: {
  communities: JoinedCommunity[];
  selected: JoinedCommunity | null;
  onSelect: (c: JoinedCommunity) => void;
  block?: boolean;
  disabled?: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className={cn(
            "flex h-10 items-center gap-2 rounded-chip bg-surface-2 pl-1.5 pr-3 text-sm font-semibold transition-colors hover:bg-surface-3",
            block && "h-12 w-full",
            !selected && "text-fg-muted"
          )}
        >
          {selected ? (
            <CommunityAvatar name={selected.name} size="xs" className="size-7" />
          ) : (
            <span className="flex size-7 items-center justify-center rounded-full bg-surface text-fg-muted">
              <Sparkles className="size-3.5" />
            </span>
          )}
          <span className="flex-1 truncate text-left">
            {selected ? `c/${selected.name}` : "Choose community"}
          </span>
          <ChevronsUpDown className="size-3.5 opacity-60" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        {communities.map((c) => (
          <DropdownMenuItem key={c.id} onClick={() => onSelect(c)}>
            <CommunityAvatar name={c.name} size="xs" />
            <span className="flex-1 truncate">c/{c.name}</span>
            {selected?.id === c.id && <Check className="text-tint-text" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/* ── Composer ───────────────────────────────────────────────────────────── */
function PostComposer({ joinedCommunities }: { joinedCommunities: JoinedCommunity[] }) {
  const { data: session } = useSession();
  const router = useRouter();
  const composerRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isMobileComposerOpen, setIsMobileComposerOpen] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [selectedCommunity, setSelectedCommunity] = useState<JoinedCommunity | null>(null);
  const composer = usePostComposer(selectedCommunity?.id ?? null);
  const { setStatus } = composer;

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 767px)");

    const syncViewport = (event?: MediaQueryListEvent) => {
      const matches = event?.matches ?? mediaQuery.matches;
      setIsMobileViewport(matches);
      if (matches) setIsExpanded(false);
      else setIsMobileComposerOpen(false);
    };

    syncViewport();
    mediaQuery.addEventListener("change", syncViewport);
    return () => mediaQuery.removeEventListener("change", syncViewport);
  }, []);

  function openComposer() {
    setStatus(null);
    if (window.matchMedia("(max-width: 767px)").matches) {
      setIsMobileComposerOpen(true);
    } else {
      // Focus the title at once: later, it would take the focus from where the reader went next (#420).
      flushSync(() => setIsExpanded(true));
      titleRef.current?.focus({ preventScroll: true });
      composerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  // Global + buttons on this page ask us to open the composer…
  useComposeRequest(() => {
    if (!session?.user) {
      router.push("/login");
      return;
    }
    openComposer();
  });

  // …and from other pages they link to /#compose.
  useEffect(() => {
    if (window.location.hash !== "#compose") return;
    history.replaceState(null, "", window.location.pathname + window.location.search);
    const id = setTimeout(openComposer, 0);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!isMobileComposerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isMobileComposerOpen]);

  // Clicking away from an untouched composer folds it back up.
  const isEmpty = composer.isEmpty;
  useEffect(() => {
    if (!isExpanded || isMobileViewport) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      // Ignore clicks inside portalled menus (community picker, link popover).
      if (target.closest("[data-slot=dropdown-menu-content],[data-slot=popover-content]")) return;
      if (!composerRef.current?.contains(target) && isEmpty) setIsExpanded(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [isExpanded, isMobileViewport, isEmpty]);

  function submitPost(options?: { closeMobileComposer?: boolean }) {
    // Every post goes to a community the author picked (#195).
    if (!selectedCommunity) {
      setStatus({
        type: "error",
        text: joinedCommunities.length > 0 ? "Pick a community to post in." : "Join a community to post.",
      });
      return;
    }
    composer.submit({ communityId: selectedCommunity.id }, () => {
      if (options?.closeMobileComposer) setIsMobileComposerOpen(false);
      else setIsExpanded(false);
    });
  }

  if (!session?.user) return null;

  const handle = session.user.username || session.user.name || "you";
  const messageBlock = (
    <>
      {composer.notice && <InlineAlert>{composer.notice}</InlineAlert>}
      <ActionAlert message={composer.status} />
    </>
  );
  const { isPending } = composer;
  // Nowhere to post yet: keep Post disabled rather than let it fail.
  const canSubmit = composer.canSubmit && joinedCommunities.length > 0;

  return (
    <>
      {/* Inline composer (tablet/desktop) + trigger (mobile) */}
      <div
        ref={composerRef}
        className={cn(
          "rounded-card border bg-surface p-3 shadow-card transition-[border-color,box-shadow] duration-200",
          isExpanded ? "border-tint-line ring-4 ring-tint-softer" : "border-line"
        )}
      >
        {!isExpanded ? (
          <div className="flex items-center gap-3">
            <Avatar name={handle} src={session.user.image} size="md" />
            <button
              type="button"
              className="flex h-11 flex-1 items-center rounded-chip bg-surface-2 px-4 text-left text-[15px] text-fg-subtle transition-colors hover:bg-surface-3"
              onClick={openComposer}
            >
              What&apos;s on your mind?
            </button>
            <Button size="icon" variant="soft" className="md:hidden" aria-label="Write a post" onClick={openComposer}>
              <PenLine />
            </Button>
          </div>
        ) : (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              submitPost();
            }}
          >
            <PostEditor
              key={composer.editorKey}
              handleRef={composer.editorRef}
              titleRef={titleRef}
              onChange={composer.setDraft}
              disabled={isPending}
              titlePlaceholder="What's on your mind?"
            />
            <ComposerFlairPicker composer={composer} />
            {messageBlock}
            <div className="flex items-center justify-between gap-3">
              {joinedCommunities.length > 0 ? (
                <CommunityPicker
                  communities={joinedCommunities}
                  selected={composer.saved?.community ?? selectedCommunity}
                  disabled={!!composer.saved}
                  onSelect={setSelectedCommunity}
                />
              ) : (
                <JoinToPost />
              )}
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setIsExpanded(false);
                    setStatus(null);
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={!canSubmit}>
                  {composer.submitLabel}
                </Button>
              </div>
            </div>
          </form>
        )}
        {!isExpanded && composer.status?.type === "success" && <div className="pt-3">{messageBlock}</div>}
      </div>

      {/* Full-screen composer (mobile) */}
      {isMobileComposerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create a post"
          className="fixed inset-0 z-50 flex flex-col bg-surface animate-in slide-in-from-bottom-8 fade-in-0 duration-300 md:hidden"
        >
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              submitPost({ closeMobileComposer: true });
            }}
          >
            <div className="flex h-(--topbar-h) shrink-0 items-center justify-between border-b border-line px-2">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close"
                onClick={() => setIsMobileComposerOpen(false)}
              >
                <X className="size-6" />
              </Button>
              <p className="font-display text-lg font-semibold">{composer.saved ? "Edit post" : "New post"}</p>
              <Button type="submit" size="sm" className="mr-2" disabled={!canSubmit}>
                {composer.submitLabel}
              </Button>
            </div>

            <PostEditor
              key={composer.editorKey}
              handleRef={composer.editorRef}
              layout="sheet"
              autoFocus
              onChange={composer.setDraft}
              disabled={isPending}
              titlePlaceholder="Give it a title"
              header={
                <>
                  {joinedCommunities.length > 0 ? (
                    <CommunityPicker
                      block
                      communities={joinedCommunities}
                      selected={composer.saved?.community ?? selectedCommunity}
                      disabled={!!composer.saved}
                      onSelect={setSelectedCommunity}
                    />
                  ) : (
                    <JoinToPost />
                  )}
                  <ComposerFlairPicker composer={composer} />
                  {messageBlock}
                </>
              }
            />
          </form>
        </div>
      )}
    </>
  );
}

/** Shown instead of the community picker before the user has joined anywhere (#195). */
function JoinToPost() {
  return (
    <p className="text-sm text-fg-muted">
      <Link href="/communities" className="font-semibold text-tint-text underline-offset-2 hover:underline">
        Join a community
      </Link>{" "}
      to post.
    </p>
  );
}

/* ── Right rail (xl+) ───────────────────────────────────────────────────── */
/** The first posts of the Events feed (#420). */
function UpcomingEvents({ posts }: { posts: PostCardData[] }) {
  return (
    <section className="rounded-card border border-line bg-surface p-5 shadow-card">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-[0.7rem] bg-event text-event-fg">
          <CalendarDays className="size-4" />
        </span>
        <h2 className="flex-1 text-lg font-semibold">Upcoming events</h2>
        {posts.length > 0 && (
          <Link href="/?sort=events" className="text-sm font-semibold text-tint-text underline-offset-2 hover:underline">
            All events
          </Link>
        )}
      </div>
      {posts.length === 0 ? (
        <p className="text-sm text-fg-muted">{HOME_FEED_TABS.events.empty.description}</p>
      ) : (
        <ul className="space-y-1">
          {posts.map((p) => {
            const start = eventTimeParts(p.event!.startTime);
            return (
              <li key={p.id}>
                <Link
                  href={`/communities/${p.communityName}/comments/${p.id}/${slugify(p.title)}`}
                  className="flex items-center gap-3 rounded-[0.9rem] p-2 transition-colors hover:bg-surface-2"
                >
                  <span className="flex w-11 shrink-0 flex-col items-center rounded-[0.7rem] bg-[color-mix(in_oklab,var(--event)_30%,var(--surface))] py-1 leading-none">
                    <span className="text-[10px] font-bold uppercase">
                      {start.month}
                    </span>
                    <span className="font-display text-lg font-extrabold">
                      {start.day}
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{p.title}</span>
                    <span className="block truncate text-xs text-fg-muted">
                      c/{p.communityName} · {p.event!.participantCount} going
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ── Page ───────────────────────────────────────────────────────────────── */
const TAB_ICONS = { new: Clock3, top: Flame, events: CalendarDays };
const EMPTY_ICONS = { ...TAB_ICONS, new: Sparkles };

const SORT_OPTIONS = HOME_FEED_SORTS.map((value) => ({ value, label: HOME_FEED_TABS[value].label, icon: TAB_ICONS[value] }));

/** Latest, Top and Events (#420): each its own feed from the server, with the tab in the address. */
export function HomePageClient({
  sort,
  feed,
  upcoming,
  joinedCommunities,
  notice,
}: {
  sort: HomeFeedSort;
  /** The first batch; the rest loads as the reader scrolls (#167). */
  feed: Page<FeedPost>;
  /** For the "Upcoming events" box. */
  upcoming: PostCardData[];
  joinedCommunities: JoinedCommunity[];
  /** Above the composer, e.g. "Protect your account" (#349). */
  notice?: React.ReactNode;
}) {
  const { data: session } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const list = useInfiniteFeed(`home:${sort}`, feed, (cursor) => loadHomeFeedAction(cursor, sort));
  const posts = list.items;

  // The picked tab shows at once, with a skeleton until its posts arrive.
  const [isSwitching, startSwitch] = useTransition();
  const [tab, setTab] = useOptimistic(sort);
  const switchTo = (next: HomeFeedSort) => {
    if (next === tab) return;
    startSwitch(() => {
      setTab(next);
      router.push(next === "new" ? pathname : `${pathname}?sort=${next}`, { scroll: false });
    });
  };
  const { empty } = HOME_FEED_TABS[sort];
  const EmptyIcon = EMPTY_ICONS[sort];

  const greetingName = session?.user?.username || session?.user?.name;

  return (
    <div className="mx-auto flex w-full max-w-[1080px] gap-8 px-3 pt-4 sm:px-6 md:pt-8">
      <div className="mx-auto w-full max-w-[640px] min-w-0 space-y-4">
        <header className="space-y-1 px-1">
          <p className="text-sm font-semibold text-tint-text">
            {greetingName ? `Hey ${greetingName} 👋` : "Welcome to AreSocial"}
          </p>
          <h1 className="text-3xl font-bold md:text-4xl">Your feed</h1>
        </header>

        {notice}

        <PostComposer joinedCommunities={joinedCommunities} />

        <SegmentedControl
          aria-label="Sort feed"
          options={SORT_OPTIONS}
          value={tab}
          onChange={switchTo}
        />

        <section className="space-y-3 sm:space-y-4" aria-label="Posts">
          {isSwitching ? (
            <LoadingRegion label="Loading posts">
              <FeedSkeleton />
            </LoadingRegion>
          ) : (
            <>
              {posts.length > 0 ? (
                posts.map((post, i) => <PostCard key={post.id} post={post} index={i} onDeleted={() => list.remove(post.id)} />)
              ) : (
                <EmptyState
                  icon={<EmptyIcon />}
                  title={empty.title}
                  description={empty.description}
                  action={
                    <Button asChild>
                      <Link href="/communities">Explore communities</Link>
                    </Button>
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
            </>
          )}
        </section>
      </div>

      <aside className="hidden w-[320px] shrink-0 xl:block">
        <div className="sticky top-24 space-y-4">
          <UpcomingEvents posts={upcoming} />
        </div>
      </aside>
    </div>
  );
}
