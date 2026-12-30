"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ArrowDownWideNarrow,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Flame,
  MessageSquare,
  Search,
  SearchX,
  Sparkles,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { AuthPrompt } from "@/components/auth/auth-prompt";
import { CommunityCard } from "@/components/community/community-card";
import { useCommentScore } from "@/components/comments/comment-score";
import { PostCard } from "@/components/post/post-card";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineAlert } from "@/components/ui/inline-alert";
import { HighlightedText } from "@/components/ui/highlighted-text";
import { Input } from "@/components/ui/input";
import { Item, ItemList, ItemMeta, MetaDot } from "@/components/ui/item-list";
import { PageHeader } from "@/components/ui/page-header";
import { RelativeTime } from "@/components/ui/relative-time";
import {
  SectionPanel,
  SectionTabList,
  SectionTabs,
  SegmentedControl,
  type SegmentedOption,
} from "@/components/ui/segmented-control";
import type { Dated } from "@/lib/dated";
import { formatCount, formatTotal } from "@/lib/format";
import { searchHref } from "@/lib/search/url";
import { UserBadge } from "@/components/ui/user-badge";
import type { CommentSearchHit, SearchResults, UserSearchHit } from "@/lib/services/search";
import { cn, postPath } from "@/lib/utils";
import { SearchTips } from "@/components/search/search-tips";
import { removeSearchToken, type SearchOperator } from "@aresocial/shared/search-syntax";
import { SEARCH_LIMITS, SEARCH_TYPES, type SearchParams, type SearchSort, type SearchType } from "@aresocial/shared/validations/search";

const TYPE_LABELS: Record<SearchType, { label: string; icon: SegmentedOption<SearchType>["icon"] }> = {
  posts: { label: "Posts", icon: FileText },
  comments: { label: "Comments", icon: MessageSquare },
  communities: { label: "Communities", icon: UsersRound },
  users: { label: "People", icon: Users },
};

/** "Top" means something different for each type, so the label says what. */
const SORT_LABELS: Record<SearchType, Record<SearchSort, string>> = {
  posts: { relevance: "Relevance", new: "New", top: "Top" },
  comments: { relevance: "Relevance", new: "New", top: "Top" },
  communities: { relevance: "Relevance", new: "New", top: "Most members" },
  users: { relevance: "Relevance", new: "Newest", top: "Most karma" },
};

const SORT_ICONS = { relevance: Sparkles, new: Clock, top: Flame } as const;

/**
 * The search page (#124). Everything lives in the URL, so results can be
 * shared and the back button works; this component only navigates.
 */
export function SearchPageClient({
  params,
  results,
  asOf,
  error,
}: {
  params: SearchParams;
  results: SearchResults | null;
  /** When the server read the results (#379). */
  asOf: number;
  error: string | null;
}) {
  const router = useRouter();
  const { status } = useSession();
  const isLoggedIn = status === "authenticated";
  const [isPending, startTransition] = useTransition();
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);

  const scope = results?.community?.name ?? params.community ?? null;
  const operators = results?.operators ?? [];
  // in:name in the query: its chip is with the other operators.
  const scopeFromQuery = operators.some((o) => o.kind === "community");
  const typeOperator = operators.find((o) => o.kind === "type");
  // A scoped search is about posts and comments (see services/search.ts).
  const type: SearchType = results?.type ?? (scope ? "posts" : params.type);
  const tooShort = params.q.length > 0 && params.q.length < SEARCH_LIMITS.queryMin;

  function go(next: Partial<SearchParams>) {
    startTransition(() => router.push(searchHref({ ...params, page: 1, ...next })));
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
    go({ q });
  }

  /** Picking a tab replaces a typed type: operator, which would otherwise win. */
  function pickType(t: SearchType) {
    go({ type: t, q: typeOperator ? removeSearchToken(params.q, typeOperator.token) : params.q });
  }

  const typeOptions: SegmentedOption<SearchType>[] = SEARCH_TYPES.filter(
    (t) => !scope || t === "posts" || t === "comments"
  ).map((t) => ({
    value: t,
    ...TYPE_LABELS[t],
    count: results && params.q && !tooShort ? results.counts[t] : undefined,
    countMore: results?.more[t],
  }));
  const sortOptions: SegmentedOption<SearchSort>[] = (["relevance", "new", "top"] as const).map((s) => ({
    value: s,
    label: SORT_LABELS[type][s],
    icon: SORT_ICONS[s],
  }));

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-5 sm:px-6 sm:py-8">
      <AuthPrompt open={showAuthPrompt} onOpenChange={setShowAuthPrompt} />

      <PageHeader
        title="Search"
        description={
          results && params.q && !tooShort
            ? `${formatTotal(results.total, results.more[results.type])} ${results.total === 1 ? "result" : "results"} for “${params.q}”`
            : "Find posts, comments, communities and people."
        }
      />

      <SectionTabs value={type} onChange={pickType}>
        <div className="sticky top-below-topbar z-20 -mx-4 mb-5 space-y-2 bg-canvas/90 px-4 py-2 backdrop-blur-xl sm:-mx-6 sm:px-6">
          <form role="search" onSubmit={submit} className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" />
            <Input
              key={params.q}
              type="search"
              name="q"
              defaultValue={params.q}
              maxLength={SEARCH_LIMITS.queryMax}
              placeholder={scope ? `Search in c/${scope}` : "Search AreSocial"}
              aria-label="Search"
              enterKeyHint="search"
              autoFocus={!params.q}
              className="pl-10 pr-10 [&::-webkit-search-cancel-button]:hidden"
            />
            {params.q && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => go({ q: "" })}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2"
              >
                <X />
              </Button>
            )}
          </form>

          {(operators.length > 0 || (scope && !scopeFromQuery)) && (
            <div className="flex flex-wrap items-center gap-2">
              {operators.map((op) => (
                <Chip key={op.token} tone="tint" size="md">
                  {operatorLabel(op)}
                  <Link
                    href={searchHref({ ...params, q: removeSearchToken(params.q, op.token), page: 1 })}
                    aria-label={`Remove ${operatorLabel(op)}`}
                    className="-mr-1 ml-0.5 rounded-full p-0.5 hover:bg-tint-line/40"
                  >
                    <X />
                  </Link>
                </Chip>
              ))}
              {scope && !scopeFromQuery && (
                <Chip tone="tint" size="md">
                  in c/{scope}
                  <Link
                    href={searchHref({ ...params, community: undefined, page: 1 })}
                    aria-label={`Search everywhere, not only in c/${scope}`}
                    className="-mr-1 ml-0.5 rounded-full p-0.5 hover:bg-tint-line/40"
                  >
                    <X />
                  </Link>
                </Chip>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <SectionTabList aria-label="What to search" options={typeOptions} tone="tint" className="min-w-0" />

            {/* Phones: sort in a compact menu. */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                {/* Icon only, so the type tabs keep the row; tinted when not sorted by relevance. */}
                <Button
                  variant={params.sort === "relevance" ? "ghost" : "soft"}
                  size="icon-sm"
                  className="shrink-0 sm:hidden"
                  aria-label={`Sort: ${SORT_LABELS[type][params.sort]}`}
                >
                  <ArrowDownWideNarrow />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuRadioGroup value={params.sort} onValueChange={(s) => go({ sort: s as SearchSort })}>
                  {sortOptions.map((o) => (
                    <DropdownMenuRadioItem key={o.value} value={o.value}>
                      {o.label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="flex items-center justify-between gap-2">
            <SegmentedControl
              aria-label="Sort results"
              options={sortOptions}
              value={params.sort}
              onChange={(s) => go({ sort: s })}
              variant="ghost"
              className="max-sm:hidden"
            />
            <span className="sm:hidden" />
            <SearchTips />
          </div>
        </div>

        <SectionPanel aria-busy={isPending} className={cn("transition-opacity", isPending && "pointer-events-none opacity-60")}>
          {error ? (
            <InlineAlert tone="danger">{error}</InlineAlert>
          ) : !params.q ? (
            <EmptyState
              icon={<Search />}
              title="What are you looking for?"
              description="Search posts, comments, communities and people. Accents don't matter, and the start of a word is enough."
            />
          ) : tooShort ? (
            <EmptyState
              icon={<Search />}
              title="Keep typing"
              description={`Type at least ${SEARCH_LIMITS.queryMin} characters to search.`}
            />
          ) : !results || results.items.length === 0 ? (
            <NoResults query={params.q} scope={scope} onEverywhere={() => go({ community: undefined, q: withoutScope(params.q, operators) })} />
          ) : (
            <>
              <ResultList results={results} asOf={asOf} isLoggedIn={isLoggedIn} onGuestAction={() => setShowAuthPrompt(true)} />
              <Pagination params={params} page={params.page} pageCount={results.pageCount} />
            </>
          )}
        </SectionPanel>
      </SectionTabs>
    </div>
  );
}

function ResultList({
  results,
  asOf,
  isLoggedIn,
  onGuestAction,
}: {
  results: SearchResults;
  asOf: number;
  isLoggedIn: boolean;
  onGuestAction: () => void;
}) {
  switch (results.type) {
    case "posts":
      return (
        <div className="space-y-3 sm:space-y-4">
          {results.items.map((post, i) => (
            <PostCard key={post.id} post={{ ...post, asOf }} index={i} highlight={post.highlight} onGuestAction={onGuestAction} />
          ))}
        </div>
      );
    case "comments":
      return (
        <ItemList>
          {results.items.map((comment) => (
            <CommentRow key={comment.id} comment={{ ...comment, asOf }} />
          ))}
        </ItemList>
      );
    case "communities":
      return (
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
          {results.items.map((c) => (
            <CommunityCard
              key={c.id}
              community={c}
              isMember={c.joined}
              isOwner={c.owned}
              isLoggedIn={isLoggedIn}
              onGuestAction={onGuestAction}
            />
          ))}
        </div>
      );
    case "users":
      return (
        <ItemList>
          {results.items.map((user) => (
            <UserRow key={user.id} user={user} />
          ))}
        </ItemList>
      );
  }
}

/** A matching comment: its snippet links into the thread, with the post it's on. */
function CommentRow({ comment }: { comment: CommentSearchHit & Dated }) {
  const score = useCommentScore(comment);
  const author = comment.author.username;
  return (
    <Item leading={<Avatar name={author ?? "deleted"} src={comment.author.image} size="sm" />}>
      <p className="line-clamp-3 text-sm">
        <Link href={comment.href} className="hover:underline">
          <HighlightedText segments={comment.snippet} />
        </Link>
      </p>
      <ItemMeta>
        {author ? (
          <span className="flex min-w-0 items-center gap-1">
            <Link href={`/u/${author}`} className="truncate hover:underline">
              u/{author}
            </Link>
            {comment.author.badge && <UserBadge badge={comment.author.badge} />}
          </span>
        ) : (
          <span>[deleted]</span>
        )}
        <MetaDot />
        <span className="truncate">
          on{" "}
          <Link href={postPath(comment.post.communityName, comment.post.id, comment.post.title)} className="font-medium hover:underline">
            {comment.post.title}
          </Link>{" "}
          in{" "}
          <Link href={`/communities/${comment.post.communityName}`} className="hover:underline">
            c/{comment.post.communityName}
          </Link>
        </span>
        <MetaDot />
        <span>{formatCount(score)} points</span>
        <MetaDot />
        <RelativeTime date={comment.createdAt} suffix />
      </ItemMeta>
    </Item>
  );
}

const TYPE_NAMES: Record<SearchType, string> = { posts: "posts", comments: "comments", communities: "communities", users: "people" };

/** The query without its in: operator, if it has one. */
function withoutScope(q: string, operators: SearchOperator[]): string {
  const scopeOp = operators.find((o) => o.kind === "community");
  return scopeOp ? removeSearchToken(q, scopeOp.token) : q;
}

/** What an operator chip says. */
function operatorLabel(op: SearchOperator): string {
  switch (op.kind) {
    case "community":
      return `in c/${op.value}`;
    case "author":
      return `by u/${op.value}`;
    case "phrase":
      return `“${op.value}”`;
    case "exclude":
      return `without “${op.value}”`;
    case "type":
      return `only ${TYPE_NAMES[op.value]}`;
    case "time":
      return `past ${op.value}`;
    case "flair":
      return `flair ${op.value}`;
  }
}

function UserRow({ user }: { user: UserSearchHit }) {
  return (
    <Item leading={<Avatar name={user.username} src={user.image} />}>
      <p className="flex min-w-0 items-center gap-1.5 font-semibold">
        <Link href={`/u/${user.username}`} className="truncate hover:underline">
          u/{user.username}
        </Link>
        {user.badge && <UserBadge badge={user.badge} />}
      </p>
      <ItemMeta>
        {user.name && user.name !== user.username && (
          <>
            <span className="truncate">{user.name}</span>
            <MetaDot />
          </>
        )}
        <span>{formatCount(user.karma)} karma</span>
        <MetaDot />
        <span>
          Joined <RelativeTime date={user.createdAt} suffix />
        </span>
      </ItemMeta>
    </Item>
  );
}

function NoResults({ query, scope, onEverywhere }: { query: string; scope: string | null; onEverywhere: () => void }) {
  const words = query.split(" ").length;
  return (
    <EmptyState
      icon={<SearchX />}
      title="No results"
      description={
        scope
          ? `Nothing in c/${scope} matches “${query}”.`
          : words > 1
            ? `Nothing matches all of “${query}”. Try fewer words.`
            : `Nothing matches “${query}”. Check the spelling or try another word.`
      }
      action={scope ? <Button onClick={onEverywhere}>Search everywhere</Button> : undefined}
    />
  );
}

function Pagination({ params, page, pageCount }: { params: SearchParams; page: number; pageCount: number }) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-6 flex items-center justify-between gap-3">
      {page > 1 ? (
        <Button asChild variant="outline" size="sm">
          <Link href={searchHref({ ...params, page: page - 1 })} rel="prev">
            <ChevronLeft /> Previous
          </Link>
        </Button>
      ) : (
        <span />
      )}
      <span className="text-sm text-fg-muted tabular-nums">
        Page {page} of {pageCount}
      </span>
      {page < pageCount ? (
        <Button asChild variant="outline" size="sm">
          <Link href={searchHref({ ...params, page: page + 1 })} rel="next">
            Next <ChevronRight />
          </Link>
        </Button>
      ) : (
        <span />
      )}
    </nav>
  );
}
