"use client";

import { useEffect, useLayoutEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import { FocusScope } from "radix-ui/internal";
import { loginHref } from "@/lib/auth-redirect";
import { COMPOSE_FALLBACK_HREF, useComposeRequest } from "@/lib/compose";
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
import { PostEditor, preloadPostEditorProps } from "@/components/post/editor/lazy-post-editor";
import { FeedMore } from "@/components/post/feed-more";
import { FeedSkeleton } from "@/components/loading/skeletons";
import { LoadingRegion } from "@/components/ui/skeleton";
import { useDiscardSheet } from "@/hooks/use-discard-sheet";
import { useMediaQuery } from "@/hooks/use-media-query";
import { usePostComposer } from "@/hooks/use-post-composer";
import { useReturnFocus } from "@/hooks/use-return-focus";
import { ComposerFlairPicker } from "@/components/flairs/composer-flair-picker";
import { useInfiniteFeed } from "@/hooks/use-infinite-feed";
import type { Dated } from "@/lib/dated";
import { loadHomeFeedAction } from "@/actions/feed";
import type { Page } from "@aresocial/shared/api";
import { CONTINUE_DRAFT_LABEL } from "@/lib/post-draft";
import { eventTimeParts } from "@aresocial/shared/event-time";
import { HOME_FEED_TABS } from "@aresocial/shared/home-feed";
import { HOME_FEED_SORTS, type HomeFeedSort } from "@aresocial/shared/validations/api";
import { draftPlace } from "@/lib/unsent-drafts";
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
const preventDefault = (event: Event) => event.preventDefault();

/**
 * One composer for every width: a card in the page, or the full screen on
 * phones. Turning a phone or resizing the window only changes how it looks,
 * so the text, the uploads and the cursor stay (#368). Full screen, it holds
 * the focus and closes on Escape, like a dialog (#424).
 */
function PostComposer({ joinedCommunities }: { joinedCommunities: JoinedCommunity[] }) {
  const { data: session } = useSession();
  const router = useRouter();
  const composerRef = useRef<HTMLDivElement>(null);
  const promptRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const isPhone = useMediaQuery("(max-width: 767px)");
  const isSheet = isOpen && isPhone;
  const composer = usePostComposer(draftPlace.home);
  const { editorRef, setStatus, isPending, isEmpty, unsaved, reset } = composer;

  function openComposer() {
    setStatus(null);
    // Focus the title at once: later, it would take the focus from where the reader went next (#420).
    flushSync(() => setIsOpen(true));
    editorRef.current?.focus();
    if (!window.matchMedia("(max-width: 767px)").matches) {
      composerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  const returnFocus = useReturnFocus(isOpen, { form: composerRef, button: promptRef });
  function close() {
    returnFocus();
    setIsOpen(false);
    reset();
  }
  const discard = useDiscardSheet({
    kind: composer.saved ? "edit" : "post",
    onDiscard: close,
    focusText: () => editorRef.current?.focus(),
    focusAfterDiscard: () => promptRef.current?.focus(),
  });
  const cancel = () => (unsaved ? discard.ask() : close());

  // Global + buttons on this page ask us to open the composer…
  useComposeRequest(() => {
    if (!session?.user) {
      router.push(loginHref(COMPOSE_FALLBACK_HREF));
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
    if (!isSheet) return;
    const card = composerRef.current;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
      // Still open: the phone was turned, and the composer is a card in the page now.
      if (card?.querySelector("form")) card.scrollIntoView({ block: "nearest" });
    };
  }, [isSheet]);

  // Full screen, the focus is always inside: on the composer itself while the editor still loads,
  // and while posting turns the fields off. A layout effect, so a late editor sees it waiting there.
  useLayoutEffect(() => {
    const card = composerRef.current;
    if (isSheet && (isPending || !card?.contains(document.activeElement))) card?.focus();
  }, [isSheet, isPending]);

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const { currentTarget, target } = event;
    // React also passes on keys from the menus and sheets opened in here, which have their own Escape.
    if (!isSheet || event.defaultPrevented || !currentTarget.contains(target as Node)) return;
    if (event.key === "Escape" && !event.nativeEvent.isComposing && !isPending) {
      event.preventDefault();
      cancel();
    }
    // Back from the composer itself would leave it.
    if (event.key === "Tab" && event.shiftKey && target === currentTarget) event.preventDefault();
  }

  // Clicking away from an untouched composer folds it back up.
  useEffect(() => {
    if (!isOpen || isPhone || unsaved) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      // Ignore clicks inside portalled menus (community picker, link popover).
      if (target.closest("[data-slot=dropdown-menu-content],[data-slot=popover-content]")) return;
      if (!composerRef.current?.contains(target)) setIsOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [isOpen, isPhone, unsaved]);

  function submitPost() {
    // Every post goes to a community the author picked (#195).
    if (!composer.community) {
      setStatus({
        type: "error",
        text: joinedCommunities.length > 0 ? "Pick a community to post in." : "Join a community to post.",
      });
      return;
    }
    composer.submit(() => {
      returnFocus();
      setIsOpen(false);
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
  // Nowhere to post yet: keep Post disabled rather than let it fail.
  const canSubmit = composer.canSubmit && joinedCommunities.length > 0;
  const picker =
    joinedCommunities.length > 0 ? (
      <CommunityPicker
        block={isSheet}
        communities={joinedCommunities}
        selected={composer.community}
        disabled={!!composer.saved || isPending}
        onSelect={composer.setCommunity}
      />
    ) : (
      <JoinToPost />
    );

  return (
    // Always there, so switching it on for phones doesn't rebuild the editor. Where the focus goes is decided above.
    <FocusScope.Root
      asChild
      loop={isSheet}
      trapped={isSheet}
      tabIndex={isSheet ? -1 : undefined}
      onMountAutoFocus={preventDefault}
      onUnmountAutoFocus={preventDefault}
    >
      <div
        ref={composerRef}
        onKeyDown={onKeyDown}
        {...(isSheet && { role: "dialog", "aria-modal": true, "aria-label": "Create a post" })}
        className={
          isSheet
            ? "fixed inset-0 z-50 m-0 flex flex-col bg-surface outline-none animate-in slide-in-from-bottom-8 fade-in-0 duration-300"
            : cn(
                "rounded-card border bg-surface p-3 shadow-card transition-[border-color,box-shadow] duration-200",
                isOpen ? "border-tint-line ring-4 ring-tint-softer" : "border-line"
              )
        }
      >
        {!isOpen ? (
          <div className="flex items-center gap-3">
            <Avatar name={handle} src={session.user.image} size="md" />
            <button
              ref={promptRef}
              type="button"
              className="flex h-11 flex-1 items-center rounded-chip bg-surface-2 px-4 text-left text-[15px] text-fg-subtle transition-colors hover:bg-surface-3"
              onClick={openComposer}
              {...preloadPostEditorProps}
            >
              {isEmpty ? "What's on your mind?" : CONTINUE_DRAFT_LABEL}
            </button>
            <Button size="icon" variant="soft" className="md:hidden" aria-label="Write a post" onClick={openComposer} {...preloadPostEditorProps}>
              <PenLine />
            </Button>
          </div>
        ) : (
          <form
            className={isSheet ? "flex min-h-0 flex-1 flex-col" : "flex flex-col gap-3"}
            onSubmit={(e) => {
              e.preventDefault();
              submitPost();
            }}
          >
            {isSheet && (
              <div className="flex h-(--topbar-h) shrink-0 items-center justify-between border-b border-line px-2">
                <Button type="button" variant="ghost" size="icon" aria-label="Close" onClick={cancel} disabled={isPending}>
                  <X className="size-6" />
                </Button>
                <p className="font-display text-lg font-semibold">{composer.saved ? "Edit post" : "New post"}</p>
                <Button type="submit" size="sm" className="mr-2" disabled={!canSubmit}>
                  {composer.submitLabel}
                </Button>
              </div>
            )}
            <PostEditor
              key={composer.editorKey}
              initial={composer.draft}
              handleRef={editorRef}
              layout={isSheet ? "sheet" : "inline"}
              onChange={composer.setDraft}
              disabled={isPending}
              titlePlaceholder={isSheet ? "Give it a title" : "What's on your mind?"}
              header={
                isSheet && (
                  <>
                    {picker}
                    <ComposerFlairPicker composer={composer} />
                    {messageBlock}
                  </>
                )
              }
            />
            {!isSheet && (
              <>
                <ComposerFlairPicker composer={composer} />
                {messageBlock}
                <div className="flex items-center justify-between gap-3">
                  {picker}
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="ghost" size="sm" onClick={cancel} disabled={isPending}>
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" disabled={!canSubmit}>
                      {composer.submitLabel}
                    </Button>
                  </div>
                </div>
              </>
            )}
          </form>
        )}
        {!isOpen && composer.status?.type === "success" && <div className="pt-3">{messageBlock}</div>}
        {discard.sheet}
      </div>
    </FocusScope.Root>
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
