"use client";

import { useMemo, useState, useTransition } from "react";
import { Clock, Compass, Flame, Plus, Search, Sparkles, UserCheck, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { AuthPrompt } from "@/components/auth/auth-prompt";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { RetryAlert } from "@/components/ui/retry-alert";
import { SegmentedControl, type SegmentedOption } from "@/components/ui/segmented-control";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { CommunityCard } from "@/components/community/community-card";
import { CommunityCardSkeleton } from "@/components/loading/skeletons";
import { loadCommunitiesAction } from "@/actions/communities";
import { callAction } from "@/lib/call-action";
import type { CommunityListItem, Page } from "@aresocial/shared/api";
import { COMMUNITY_SEARCH, noCommunityMatch } from "@aresocial/shared/communities";
import type { CommunityDirectorySort } from "@aresocial/shared/validations/api";
import { CreateCommunityForm } from "@/components/communities/create-community-form";
import { useCommunitySearch, type CommunitySearch } from "@/hooks/use-community-search";
import { useMediaQuery } from "@/hooks/use-media-query";

type View = CommunityDirectorySort | "joined";
type DirectoryPage = Page<CommunityListItem>;

const byMembers = (a: CommunityListItem, b: CommunityListItem) => b.memberCount - a.memberCount || b.postCount - a.postCount;

/**
 * The directory (#207). Popular and New are ordered by the server and load
 * a page at a time; Joined lists every community the viewer is in. The search
 * asks the server, so it finds every community from any view (#421).
 */
export function CommunitiesPageClient({
  initial,
  joined: joinedList,
}: {
  initial: Record<CommunityDirectorySort, DirectoryPage>;
  joined: CommunityListItem[];
}) {
  const { status } = useSession();
  const isLoggedIn = status === "authenticated";
  const isDesktop = useMediaQuery("(min-width: 768px)");

  const [view, setView] = useState<View>("popular");
  // The address, not a prop: going Back shows the page from the data it had first (#379).
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const { q, search, retry } = useCommunitySearch(query);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createName, setCreateName] = useState("");
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);

  const [pages, setPages] = useState(initial);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, startLoading] = useTransition();
  /** Communities joined or left here, as they are now, so every list and the search agree. */
  const [changed, setChanged] = useState<ReadonlyMap<string, CommunityListItem>>(new Map());

  const joined = useMemo(() => {
    const all = new Map([...joinedList.map((c) => [c.id, c] as const), ...changed]);
    return [...all.values()].filter((c) => c.isMember).sort(byMembers);
  }, [joinedList, changed]);
  const visible = view === "joined" ? joined : pages[view].items;

  function memberChanged(community: CommunityListItem, isMember: boolean) {
    const memberCount = community.memberCount + (isMember ? 1 : -1);
    setChanged((all) => new Map(all).set(community.id, { ...community, isMember, memberCount }));
  }

  const cards = (list: CommunityListItem[]) => (
    <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
      {list.map((listed) => {
        const c = changed.get(listed.id) ?? listed;
        return (
          <CommunityCard
            key={c.id}
            community={c}
            isMember={c.isMember}
            isOwner={c.isOwner}
            isLoggedIn={isLoggedIn}
            onGuestAction={() => setShowAuthPrompt(true)}
            onMembershipChange={(isMember) => memberChanged(c, isMember)}
          />
        );
      })}
    </div>
  );

  const nextCursor = view === "joined" ? null : pages[view].nextCursor;

  function loadMore() {
    if (view === "joined" || !nextCursor) return;
    const sort = view;
    setLoadError(null);
    startLoading(async () => {
      const result = await callAction(() => loadCommunitiesAction(sort, nextCursor));
      if ("error" in result) {
        setLoadError(result.error ?? "Couldn't load more communities.");
        return;
      }
      const { page } = result;
      setPages((p) => {
        const seen = new Set(p[sort].items.map((c) => c.id));
        return { ...p, [sort]: { items: [...p[sort].items, ...page.items.filter((c) => !seen.has(c.id))], nextCursor: page.nextCursor } };
      });
    });
  }

  const views: SegmentedOption<View>[] = [
    { value: "popular", label: "Popular", icon: Flame },
    { value: "new", label: "New", icon: Clock },
    ...(isLoggedIn ? [{ value: "joined" as const, label: "Joined", icon: UserCheck, count: joined.length }] : []),
  ];

  function openCreate(name = "") {
    setCreateName(name);
    if (isLoggedIn) setIsCreateOpen(true);
    else setShowAuthPrompt(true);
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-5 sm:px-6 sm:py-8">
      <AuthPrompt
        open={showAuthPrompt}
        onOpenChange={setShowAuthPrompt}
        title="Join AreSocial"
        description="Log in or create an account to join and start communities."
      />

      <PageHeader
        title="Communities"
        description="Find your people, or start a place for them."
        actions={
          <Button onClick={() => openCreate()} className="max-sm:hidden">
            <Plus /> New community
          </Button>
        }
      />

      {/* Search + views */}
      <div className="sticky top-14 z-20 -mx-4 mb-5 space-y-2 bg-canvas/90 px-4 py-2 backdrop-blur-xl sm:-mx-6 sm:px-6 md:top-16">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search communities"
            aria-label="Search communities"
            className="pl-10 pr-10 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2"
            >
              <X />
            </Button>
          )}
        </div>
        <SegmentedControl aria-label="Sort communities" options={views} value={view} onChange={setView} />
      </div>

      {/* Start-a-community card for mobile, where the header button is hidden */}
      <button
        type="button"
        onClick={() => openCreate()}
        className="mb-4 flex w-full items-center gap-3 rounded-card border border-dashed border-tint-line bg-tint-softer p-4 text-left sm:hidden"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-[1rem] bg-spectrum text-white shadow-float">
          <Sparkles className="size-5" />
        </span>
        <span className="min-w-0">
          <span className="block font-semibold">Start a community</span>
          <span className="block text-sm text-fg-muted">It takes less than a minute.</span>
        </span>
        <Plus className="ml-auto size-5 text-tint-text" />
      </button>

      {search.status !== "idle" ? (
        <SearchResults q={q} search={search} retry={retry} yoursFirst={view === "joined"} cards={cards} onCreate={openCreate} />
      ) : visible.length === 0 ? (
        view === "joined" ? (
          <EmptyState
            icon={<Compass />}
            title="You haven't joined any yet"
            description="Join a few communities and their posts will fill your home feed."
            action={<Button onClick={() => setView("popular")}>Explore popular</Button>}
          />
        ) : (
          <EmptyState
            icon={<Sparkles />}
            title="No communities yet"
            description="Be the first to start one."
            action={
              <Button onClick={() => openCreate()}>
                <Plus /> New community
              </Button>
            }
          />
        )
      ) : (
        cards(visible)
      )}

      {nextCursor && search.status === "idle" && visible.length > 0 && (
        <div className="mt-6 flex flex-col items-center gap-2">
          {loadError && <p className="text-sm text-danger">{loadError}</p>}
          <Button variant="soft" onClick={loadMore} disabled={isLoading}>
            {isLoading ? "Loading…" : "Load more"}
          </Button>
        </div>
      )}

      <Sheet open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <SheetContent side={isDesktop ? "right" : "bottom"} className="overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>New community</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-6">
            <CreateCommunityForm key={createName} initialName={createName} onSuccess={() => setIsCreateOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

/** What the search found (#421). Offers to create a community only when the server says the name is free. */
function SearchResults({
  q,
  search,
  retry,
  yoursFirst,
  cards,
  onCreate,
}: {
  q: string;
  search: Exclude<CommunitySearch, { status: "idle" }>;
  retry: () => void;
  /** On Joined: the viewer's communities first, the rest under their own heading. */
  yoursFirst: boolean;
  cards: (list: CommunityListItem[]) => React.ReactNode;
  onCreate: (name: string) => void;
}) {
  if (search.status === "error") return <RetryAlert onRetry={retry}>{search.error}</RetryAlert>;

  const loading = search.status === "loading";
  const found = search.data?.communities ?? [];
  const count = `${found.length}${search.data?.more ? " or more" : ""} ${found.length === 1 ? "community" : "communities"} found.`;
  const none = !loading && found.length === 0 ? noCommunityMatch(q, search.data.nameCheck) : null;
  const sections = yoursFirst
    ? [
        { title: COMMUNITY_SEARCH.yours, list: found.filter((c) => c.isMember) },
        { title: COMMUNITY_SEARCH.others, list: found.filter((c) => !c.isMember) },
      ].filter((s) => s.list.length > 0)
    : [{ title: null, list: found }];

  return (
    <>
      <span role="status" className="sr-only">
        {loading ? "" : (none?.description ?? count)}
      </span>
      {none ? (
        <EmptyState
          icon={<Search />}
          title="Nothing matches"
          description={none.description}
          action={
            none.offer && (
              <Button onClick={() => onCreate(none.offer)}>
                <Plus /> Create c/{none.offer}
              </Button>
            )
          }
        />
      ) : found.length === 0 ? (
        <div aria-hidden className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <CommunityCardSkeleton key={i} />
          ))}
        </div>
      ) : (
        <div aria-busy={loading || undefined} className="space-y-5">
          {sections.map(({ title, list }) => (
            <section key={title ?? "all"} aria-label={title ?? "Search results"}>
              {title && <h2 className="mb-3 font-display text-lg font-semibold">{title}</h2>}
              {cards(list)}
            </section>
          ))}
          {search.data?.more && <p className="text-center text-sm text-fg-muted">{COMMUNITY_SEARCH.more}</p>}
        </div>
      )}
    </>
  );
}
