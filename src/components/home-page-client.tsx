"use client";

import { toast } from "@/components/ui/toast";
import { POST_LIMITS } from "@/lib/validations/post";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useComposeRequest } from "@/lib/compose";
import { ActionAlert } from "@/components/ui/inline-alert";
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
import { CommunityAvatar } from "@/components/community/community-avatar";
import { PostCard, type PostCardData } from "@/components/post/post-card";
import { createPostAction } from "@/actions/posts";
import { cn, slugify } from "@/lib/utils";

type JoinedCommunity = { id: string; name: string };

type FeedPost = PostCardData & { authorName: string };

/* ── Community picker ───────────────────────────────────────────────────── */
function CommunityPicker({
  communities,
  selected,
  onSelect,
  block = false,
}: {
  communities: JoinedCommunity[];
  selected: JoinedCommunity | null;
  onSelect: (c: JoinedCommunity) => void;
  block?: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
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
  const titleRef = useRef<HTMLInputElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isMobileComposerOpen, setIsMobileComposerOpen] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [selectedCommunity, setSelectedCommunity] = useState<JoinedCommunity | null>(null);
  const [isPending, startPostTransition] = useTransition();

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
    if (window.matchMedia("(max-width: 767px)").matches) {
      setIsMobileComposerOpen(true);
    } else {
      setIsExpanded(true);
      composerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => titleRef.current?.focus(), 250);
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

  useEffect(() => {
    if (!isExpanded || isMobileViewport) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      // Ignore clicks inside portalled menus (community picker).
      if (target.closest("[data-slot=dropdown-menu-content]")) return;
      if (!composerRef.current?.contains(target) && !title && !body) {
        setIsExpanded(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [isExpanded, isMobileViewport, title, body]);

  async function submitPost(options?: { closeMobileComposer?: boolean }) {
    setStatusMessage(null);

    if (joinedCommunities.length > 0 && !selectedCommunity) {
      setStatusMessage({ type: "error", text: "Pick a community to post in." });
      return;
    }

    startPostTransition(async () => {
      const formData = new FormData();
      formData.set("title", title);
      formData.set("body", body);
      if (selectedCommunity) formData.set("communityId", selectedCommunity.id);

      const result = await createPostAction({}, formData);

      if (result.error) {
        setStatusMessage({ type: "error", text: result.error });
        return;
      }

      setTitle("");
      setBody("");
      setStatusMessage(null);
      toast.success(result.success ?? "Post published");

      if (options?.closeMobileComposer) setIsMobileComposerOpen(false);
      else setIsExpanded(false);
    });
  }

  if (!session?.user) return null;

  const handle = session.user.username || session.user.name || "you";

  const messageBlock = <ActionAlert message={statusMessage} />;

  const canSubmit = !isPending && title.trim().length >= 3;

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
        <div className="flex items-center gap-3">
          <Avatar name={handle} src={session.user.image} size="md" />
          <button
            type="button"
            className="flex h-11 flex-1 items-center rounded-chip bg-surface-2 px-4 text-left text-[15px] text-fg-subtle transition-colors hover:bg-surface-3 md:hidden"
            onClick={() => {
              setStatusMessage(null);
              setIsMobileComposerOpen(true);
            }}
          >
            What&apos;s on your mind?
          </button>
          <Input
            ref={titleRef}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              setIsExpanded(true);
            }}
            onFocus={() => {
              setStatusMessage(null);
              setIsExpanded(true);
            }}
            maxLength={POST_LIMITS.titleMax}
            placeholder="What's on your mind?"
            aria-label="Post title"
            className="hidden rounded-chip md:block"
          />
          <Button
            size="icon"
            variant="soft"
            className="md:hidden"
            aria-label="Write a post"
            onClick={() => setIsMobileComposerOpen(true)}
          >
            <PenLine />
          </Button>
        </div>

        <div
          className={cn(
            "hidden transition-all duration-300 ease-out-soft md:grid",
            isExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
          )}
        >
          <div className="overflow-hidden">
            <form
              className="space-y-3 pt-3"
              onSubmit={(e) => {
                e.preventDefault();
                void submitPost();
              }}
            >
              <Textarea
                name="body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Add details, links or markdown…"
                disabled={isPending}
                maxLength={POST_LIMITS.bodyMax}
                rows={4}
              />
              {messageBlock}
              <div className="flex items-center justify-between gap-3">
                {joinedCommunities.length > 0 ? (
                  <CommunityPicker
                    communities={joinedCommunities}
                    selected={selectedCommunity}
                    onSelect={setSelectedCommunity}
                  />
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setIsExpanded(false);
                      setStatusMessage(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={!canSubmit}>
                    {isPending ? "Posting…" : "Post"}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
        {!isExpanded && statusMessage?.type === "success" && (
          <div className="pt-3">{messageBlock}</div>
        )}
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
            className="flex flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              void submitPost({ closeMobileComposer: true });
            }}
          >
            <div className="flex h-(--topbar-h) items-center justify-between border-b border-line px-2">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close"
                onClick={() => setIsMobileComposerOpen(false)}
              >
                <X className="size-6" />
              </Button>
              <p className="font-display text-lg font-semibold">New post</p>
              <Button type="submit" size="sm" className="mr-2" disabled={!canSubmit}>
                {isPending ? "Posting…" : "Post"}
              </Button>
            </div>

            <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
              {joinedCommunities.length > 0 && (
                <CommunityPicker
                  block
                  communities={joinedCommunities}
                  selected={selectedCommunity}
                  onSelect={setSelectedCommunity}
                />
              )}
              <input
                name="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Give it a title"
                disabled={isPending}
                maxLength={POST_LIMITS.titleMax}
                minLength={3}
                required
                autoFocus
                className="w-full bg-transparent font-display text-2xl font-semibold tracking-tight outline-none placeholder:text-fg-subtle"
              />
              <textarea
                name="body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Say more (optional)"
                disabled={isPending}
                maxLength={POST_LIMITS.bodyMax}
                className="min-h-48 w-full flex-1 resize-none bg-transparent text-base leading-relaxed outline-none placeholder:text-fg-subtle"
              />
              {messageBlock}
            </div>
            <div className="flex items-center justify-between border-t border-line px-4 py-2 pb-safe text-xs text-fg-subtle">
              <span>Markdown supported</span>
              <span className="tabular-nums">{body.length}/2000</span>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

/* ── Right rail (xl+) ───────────────────────────────────────────────────── */
function UpcomingEvents({ posts }: { posts: FeedPost[] }) {
  const [now] = useState(() => Date.now());
  const upcoming = posts
    .filter((p) => p.event && new Date(p.event.endTime).getTime() > now)
    .sort((a, b) => new Date(a.event!.startTime).getTime() - new Date(b.event!.startTime).getTime())
    .slice(0, 4);

  return (
    <section className="rounded-card border border-line bg-surface p-5 shadow-card">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-[0.7rem] bg-event text-event-fg">
          <CalendarDays className="size-4" />
        </span>
        <h2 className="text-lg font-semibold">Upcoming events</h2>
      </div>
      {upcoming.length === 0 ? (
        <p className="text-sm text-fg-muted">No upcoming events in your feed yet.</p>
      ) : (
        <ul className="space-y-1">
          {upcoming.map((p) => {
            const start = new Date(p.event!.startTime);
            return (
              <li key={p.id}>
                <Link
                  href={`/communities/${p.communityName}/comments/${p.id}/${slugify(p.title)}`}
                  className="flex items-center gap-3 rounded-[0.9rem] p-2 transition-colors hover:bg-surface-2"
                >
                  <span className="flex w-11 shrink-0 flex-col items-center rounded-[0.7rem] bg-[color-mix(in_oklab,var(--event)_30%,var(--surface))] py-1 leading-none">
                    <span className="text-[10px] font-bold uppercase" suppressHydrationWarning>
                      {start.toLocaleString("en", { month: "short" })}
                    </span>
                    <span className="font-display text-lg font-extrabold" suppressHydrationWarning>
                      {start.getDate()}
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
type FeedSort = "latest" | "top" | "events";

const SORT_OPTIONS = [
  { value: "latest" as const, label: "Latest", icon: Clock3 },
  { value: "top" as const, label: "Top", icon: Flame },
  { value: "events" as const, label: "Events", icon: CalendarDays },
];

export function HomePageClient({
  posts,
  joinedCommunities,
}: {
  posts: FeedPost[];
  joinedCommunities: JoinedCommunity[];
}) {
  const { data: session } = useSession();
  const [sort, setSort] = useState<FeedSort>("latest");

  const visiblePosts = useMemo(() => {
    if (sort === "top") {
      return [...posts].sort((a, b) => b.upvotes - b.downvotes - (a.upvotes - a.downvotes));
    }
    if (sort === "events") return posts.filter((p) => p.event);
    return posts;
  }, [posts, sort]);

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

        <PostComposer joinedCommunities={joinedCommunities} />

        <SegmentedControl
          aria-label="Sort feed"
          options={SORT_OPTIONS}
          value={sort}
          onChange={setSort}
        />

        <section className="space-y-3 sm:space-y-4" aria-label="Posts">
          {visiblePosts.length > 0 ? (
            visiblePosts.map((post, i) => (
              <PostCard key={post.id} post={post} index={i} />
            ))
          ) : sort === "events" ? (
            <EmptyState
              icon={<CalendarDays />}
              title="No events yet"
              description="When communities you follow plan something, it shows up here."
            />
          ) : (
            <EmptyState
              icon={<Sparkles />}
              title="It's quiet in here"
              description="Join a few communities or be the first to start a conversation."
              action={
                <Button asChild>
                  <Link href="/communities">Explore communities</Link>
                </Button>
              }
            />
          )}
        </section>
      </div>

      <aside className="hidden w-[320px] shrink-0 xl:block">
        <div className="sticky top-24 space-y-4">
          <UpcomingEvents posts={posts} />
        </div>
      </aside>
    </div>
  );
}
