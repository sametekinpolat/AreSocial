"use client";

import { useMemo, useState } from "react";
import { Clock, Compass, Flame, Plus, Search, Sparkles, UserCheck, X } from "lucide-react";
import { useSession } from "next-auth/react";
import { AuthPrompt } from "@/components/auth/auth-prompt";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedControl, type SegmentedOption } from "@/components/ui/segmented-control";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { CommunityCard, type CommunityCardData } from "@/components/community/community-card";
import { CreateCommunityForm, toCommunityName } from "@/components/communities/create-community-form";
import { useMediaQuery } from "@/hooks/use-media-query";

type CommunityItem = CommunityCardData & {
  postCount: number;
  createdAt: string;
};

type View = "popular" | "new" | "joined";

const SORTERS: Record<Exclude<View, "joined">, (a: CommunityItem, b: CommunityItem) => number> = {
  popular: (a, b) => b.memberCount - a.memberCount || b.postCount - a.postCount,
  new: (a, b) => b.createdAt.localeCompare(a.createdAt),
};

export function CommunitiesPageClient({
  communities,
  joinedIds,
}: {
  communities: CommunityItem[];
  joinedIds: string[];
}) {
  const { status } = useSession();
  const isLoggedIn = status === "authenticated";
  const isDesktop = useMediaQuery("(min-width: 768px)");

  const [view, setView] = useState<View>("popular");
  const [query, setQuery] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createName, setCreateName] = useState("");
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);

  const joined = useMemo(() => new Set(joinedIds), [joinedIds]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = communities.filter(
      (c) => !q || c.name.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q)
    );
    if (view === "joined") return matches.filter((c) => joined.has(c.id)).sort(SORTERS.popular);
    return [...matches].sort(SORTERS[view]);
  }, [communities, joined, query, view]);

  const views: SegmentedOption<View>[] = [
    { value: "popular", label: "Popular", icon: Flame },
    { value: "new", label: "New", icon: Clock },
    ...(isLoggedIn ? [{ value: "joined" as const, label: "Joined", icon: UserCheck, count: joined.size }] : []),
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

      {visible.length === 0 ? (
        query ? (
          <EmptyState
            icon={<Search />}
            title="Nothing matches"
            description={`No community matches “${query.trim()}”. Maybe it's waiting for you to start it?`}
            action={
              <Button onClick={() => openCreate(toCommunityName(query))}>
                <Plus /> Create c/{toCommunityName(query)}
              </Button>
            }
          />
        ) : view === "joined" ? (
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
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {visible.map((c) => (
            <CommunityCard
              key={c.id}
              community={c}
              isMember={joined.has(c.id)}
              isLoggedIn={isLoggedIn}
              onGuestAction={() => setShowAuthPrompt(true)}
            />
          ))}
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
