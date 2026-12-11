"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, FileText, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCount } from "@/lib/format";
import type { HighlightSegment } from "@/lib/search/query";
import type { SearchSuggestions } from "@/lib/services/search";
import {
  canSuggest,
  communityFromPath,
  normalizeQuery,
  suggestOptions,
  suggestUrl,
  searchHref,
  type SuggestGroup,
  type SuggestOption,
} from "@/lib/search/suggest";
import { SEARCH_LIMITS } from "@/lib/validations/search";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { IconBadge } from "@/components/ui/icon-badge";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Skeleton } from "@/components/ui/skeleton";
import { CommunityAvatar } from "@/components/community/community-avatar";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

/*
 * Quick search in the header (#125), built as an ARIA combobox: focus stays
 * in the field, the arrow keys move `aria-activedescendant` through the
 * options, Enter opens one (or the search page), Escape closes the list.
 * Desktop shows a dropdown; phones open the same list in a full-screen sheet.
 */

/** Wait this long after the last keystroke before asking the server. */
const SUGGEST_DELAY_MS = 250;

const GROUPS: { key: SuggestGroup; label: string }[] = [
  { key: "communities", label: "Communities" },
  { key: "users", label: "People" },
  { key: "posts", label: "Posts" },
];

type Suggestions =
  | { status: "idle" }
  | { status: "loading"; data: SearchSuggestions | null }
  | { status: "done"; data: SearchSuggestions }
  | { status: "error"; error: string };

type Fetched = { url: string; data: SearchSuggestions } | { url: string; error: string };

/**
 * Suggestions for `q`, fetched after a pause. Typing on cancels the
 * request in flight. While a new query loads, the last results stay up.
 */
function useSuggestions(q: string, community: string | null): Suggestions {
  const url = canSuggest(q) ? suggestUrl(q, community) : null;
  const [fetched, setFetched] = useState<Fetched | null>(null);

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(url, { signal: controller.signal, headers: { accept: "application/json" } });
        const body = await res.json().catch(() => null);
        if (res.ok && body) setFetched({ url, data: body as SearchSuggestions });
        else setFetched({ url, error: body?.error ?? "Search isn't available right now. Please try again." });
      } catch {
        if (controller.signal.aborted) return;
        setFetched({ url, error: "Couldn't reach search. Check your connection and try again." });
      }
    }, SUGGEST_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [url]);

  if (!url) return { status: "idle" };
  if (fetched?.url === url) return "data" in fetched ? { status: "done", data: fetched.data } : { status: "error", error: fetched.error };
  return { status: "loading", data: fetched && "data" in fetched ? fetched.data : null };
}

/** Post title with the matched words in bold. Plain text only, never HTML. */
function Highlighted({ segments }: { segments: HighlightSegment[] }) {
  return segments.map((s, i) =>
    s.match ? (
      <strong key={i} className="font-bold text-fg">
        {s.text}
      </strong>
    ) : (
      <span key={i}>{s.text}</span>
    )
  );
}

function OptionBody({ option, q }: { option: SuggestOption; q: string }) {
  switch (option.kind) {
    case "scoped":
      return (
        <>
          <IconBadge size="sm">
            <Search />
          </IconBadge>
          <span className="min-w-0 flex-1 truncate font-semibold">Search in c/{option.community}</span>
        </>
      );
    case "community":
      return (
        <>
          <CommunityAvatar name={option.name} size="sm" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">c/{option.name}</span>
            <span className="block truncate text-xs text-fg-muted">
              {formatCount(option.memberCount)} {option.memberCount === 1 ? "member" : "members"}
              {option.isNsfw && " · NSFW"}
            </span>
          </span>
        </>
      );
    case "user":
      return (
        <>
          <Avatar name={option.username} src={option.image} size="sm" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">u/{option.username}</span>
            {option.name && <span className="block truncate text-xs text-fg-muted">{option.name}</span>}
          </span>
        </>
      );
    case "post":
      return (
        <>
          <IconBadge size="sm" tone="neutral">
            <FileText />
          </IconBadge>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium text-fg-muted">
              <Highlighted segments={option.title} />
            </span>
            <span className="block truncate text-xs text-fg-subtle">c/{option.communityName}</span>
          </span>
        </>
      );
    case "all":
      return (
        <>
          <IconBadge size="sm" tone="neutral">
            <Search />
          </IconBadge>
          <span className="min-w-0 flex-1 truncate font-semibold">See all results for “{q}”</span>
        </>
      );
  }
}

/** Placeholder rows while the first results load. */
function LoadingRows() {
  return (
    <div aria-hidden className="flex flex-col gap-1 px-2.5 py-1">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 py-1.5">
          <Skeleton className="size-8 rounded-full" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-2/3 rounded-full" />
            <Skeleton className="h-3 w-1/3 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

type QuickSearchProps = {
  /** `dropdown` floats under the field; `panel` fills its container (the phone sheet). */
  variant?: "dropdown" | "panel";
  /** Called after a result or the search page is opened, e.g. to close a sheet. */
  onNavigate?: () => void;
  inputRef?: React.Ref<HTMLInputElement>;
  /** Shown before the field, e.g. a back button. */
  leading?: React.ReactNode;
  className?: string;
};

export function QuickSearch({ variant = "dropdown", onNavigate, inputRef, leading, className }: QuickSearchProps) {
  const router = useRouter();
  const pathname = usePathname();
  const community = communityFromPath(pathname);
  const baseId = useId();
  const listId = `${baseId}-list`;
  const optionDomId = (option: SuggestOption) => `${baseId}-opt-${option.id}`;

  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  const q = useMemo(() => normalizeQuery(value), [value]);
  const suggestions = useSuggestions(q, community);
  const data = suggestions.status === "done" || suggestions.status === "loading" ? suggestions.data : null;
  const options = useMemo(
    () => (canSuggest(q) ? suggestOptions(q, community, data) : []),
    [q, community, data]
  );
  const activeIndex = options.findIndex((o) => o.id === activeId);
  const active = activeIndex >= 0 ? options[activeIndex] : null;
  const expanded = canSuggest(q) && (variant === "panel" || open);

  const go = (href: string, clear: boolean) => {
    setOpen(false);
    setActiveId(null);
    if (clear) setValue("");
    router.push(href);
    onNavigate?.();
  };
  const choose = (option: SuggestOption) => go(option.href, option.kind !== "all" && option.kind !== "scoped");

  const move = (step: 1 | -1) => {
    if (options.length === 0) return;
    const next = activeIndex < 0 ? (step === 1 ? 0 : options.length - 1) : (activeIndex + step + options.length) % options.length;
    setActiveId(options[next].id);
    document.getElementById(optionDomId(options[next]))?.scrollIntoView({ block: "nearest" });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      if (expanded) move(e.key === "ArrowDown" ? 1 : -1);
    } else if (e.key === "Escape" && variant === "dropdown" && expanded) {
      e.preventDefault();
      setOpen(false);
      setActiveId(null);
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (expanded && active) choose(active);
    else if (q) go(searchHref(q), false);
  };

  const empty =
    suggestions.status === "done" &&
    suggestions.data.communities.length + suggestions.data.users.length + suggestions.data.posts.length === 0;
  const resultCount = data ? data.communities.length + data.users.length + data.posts.length : 0;
  const announcement = !canSuggest(q)
    ? ""
    : suggestions.status === "loading"
      ? "Searching…"
      : suggestions.status === "error"
        ? suggestions.error
        : empty
          ? `No quick matches for ${q}.`
          : `${resultCount} ${resultCount === 1 ? "result" : "results"}.`;

  const renderOption = (option: SuggestOption) => (
    <div
      key={option.id}
      id={optionDomId(option)}
      role="option"
      aria-selected={option === active}
      data-active={option === active || undefined}
      onMouseMove={() => activeId !== option.id && setActiveId(option.id)}
      onClick={() => choose(option)}
      className="flex cursor-pointer items-center gap-3 rounded-[0.8rem] px-2.5 py-2 text-sm text-fg transition-colors data-active:bg-surface-2"
    >
      <OptionBody option={option} q={q} />
    </div>
  );

  const list = (
    <div
      id={listId}
      role="listbox"
      aria-label="Search suggestions"
      aria-busy={suggestions.status === "loading" || undefined}
      // Keep focus in the field when a row is clicked.
      onMouseDown={(e) => e.preventDefault()}
      className={cn(
        "flex flex-col gap-0.5 p-1.5",
        variant === "dropdown"
          ? "absolute inset-x-0 top-full z-50 mt-2 max-h-[min(70dvh,34rem)] overflow-y-auto rounded-[1.1rem] border border-line bg-surface text-fg shadow-float"
          : "min-h-0 flex-1 overflow-y-auto"
      )}
    >
      {options.filter((o) => o.kind === "scoped").map(renderOption)}

      {/* Status rows are visual only; the live region below reads them out. */}
      {suggestions.status === "loading" && !data && <LoadingRows />}
      {suggestions.status === "error" && (
        <InlineAlert aria-hidden role="presentation" tone="danger" className="m-1">
          {suggestions.error}
        </InlineAlert>
      )}
      {empty && (
        <p aria-hidden className="px-2.5 py-3 text-sm text-fg-muted">
          No quick matches for “{q}”. Try the full search.
        </p>
      )}

      {GROUPS.map(({ key, label }) => {
        const rows = options.filter((o) => "group" in o && o.group === key);
        if (rows.length === 0) return null;
        const headingId = `${baseId}-group-${key}`;
        return (
          <div key={key} role="group" aria-labelledby={headingId} className="mt-1 flex flex-col gap-0.5">
            <div id={headingId} className="px-2.5 pb-0.5 pt-1.5 text-xs font-bold uppercase tracking-[0.12em] text-fg-subtle">
              {label}
            </div>
            {rows.map(renderOption)}
          </div>
        );
      })}

      <div className="mt-1 border-t border-line pt-1">{options.filter((o) => o.kind === "all").map(renderOption)}</div>
    </div>
  );

  return (
    <form
      role="search"
      onSubmit={onSubmit}
      className={cn("relative w-full", variant === "panel" && "flex min-h-0 flex-1 flex-col", className)}
    >
      <div className={cn("flex items-center gap-2", variant === "panel" && "border-b border-line px-2 py-2")}>
        {leading}
        <div className="relative w-full">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-fg-subtle" />
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-label="Search"
            aria-autocomplete="list"
            aria-expanded={expanded}
            aria-controls={listId}
            aria-activedescendant={expanded && active ? optionDomId(active) : undefined}
            autoComplete="off"
            enterKeyHint="search"
            maxLength={SEARCH_LIMITS.queryMax}
            placeholder="Search posts, people or communities…"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setOpen(true);
              setActiveId(null);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
            className="h-11 w-full rounded-chip border border-transparent bg-surface-2 pl-11 pr-4 text-[15px] text-fg outline-none transition-[background-color,border-color,box-shadow] placeholder:text-fg-subtle hover:bg-surface-3 focus:border-tint focus:bg-surface focus:ring-4 focus:ring-tint-soft"
          />
        </div>
      </div>

      {expanded && list}
      {variant === "panel" && !canSuggest(q) && (
        <p className="px-4 py-6 text-center text-sm text-fg-muted">
          Type at least {SEARCH_LIMITS.queryMin} characters to search communities, people and posts.
        </p>
      )}
      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </form>
  );
}

/** Phone search: the header's search icon opens the quick search in a full-screen sheet. */
export function MobileQuickSearch({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className={className} aria-label="Search">
          <Search className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="top"
        showCloseButton={false}
        aria-describedby={undefined}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          inputRef.current?.focus();
        }}
        className="h-dvh max-h-dvh gap-0 border-b-0 pb-safe"
      >
        <SheetTitle className="sr-only">Search</SheetTitle>
        <QuickSearch
          variant="panel"
          inputRef={inputRef}
          onNavigate={() => setOpen(false)}
          leading={
            <SheetClose asChild>
              <Button variant="ghost" size="icon" aria-label="Close search">
                <ArrowLeft className="size-5" />
              </Button>
            </SheetClose>
          }
        />
      </SheetContent>
    </Sheet>
  );
}
