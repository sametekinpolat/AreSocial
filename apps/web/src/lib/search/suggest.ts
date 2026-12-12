/**
 * Client-safe helpers for the quick search in the header (#125): URLs,
 * the community scope from the current page, and the flat option list
 * the combobox moves through.
 */
import type { HighlightSegment } from "@/lib/search/query";
import type { SearchSuggestions } from "@/lib/services/search";
import { searchHref as searchPageHref } from "@/lib/search/url";
import { postPath } from "@/lib/utils";
import { COMMUNITY_LIMITS } from "@aresocial/shared/validations/community";
import { SEARCH_LIMITS, SuggestParamsSchema } from "@aresocial/shared/validations/search";

/** The query as the server will see it: spaces collapsed, trimmed, cut to the maximum. */
export function normalizeQuery(raw: string): string {
  return SuggestParamsSchema.parse({ q: raw }).q;
}

/** Whether a (normalized) query is long enough to ask for suggestions. */
export function canSuggest(q: string): boolean {
  return q.length >= SEARCH_LIMITS.queryMin;
}

function withParams(path: string, q: string, community?: string | null): string {
  const params = new URLSearchParams({ q });
  if (community) params.set("community", community);
  return `${path}?${params}`;
}

/** The full search page, optionally scoped to one community (built like every other search link). */
export function searchHref(q: string, community?: string | null): string {
  return searchPageHref({ q, community: community ?? undefined });
}

/** The quick search endpoint. */
export function suggestUrl(q: string, community?: string | null): string {
  return withParams("/api/search/suggest", q, community);
}

/** The community whose page (or a page under it) is open, if any. */
export function communityFromPath(pathname: string): string | null {
  const segment = /^\/communities\/([^/]+)/.exec(pathname)?.[1];
  if (!segment) return null;
  let name: string;
  try {
    name = decodeURIComponent(segment);
  } catch {
    return null;
  }
  return name.length <= COMMUNITY_LIMITS.nameMax && COMMUNITY_LIMITS.namePattern.test(name) ? name : null;
}

export type SuggestGroup = "communities" | "users" | "posts";

/** One row of the dropdown. `id` is stable for the same result, so the selection survives a refresh. */
export type SuggestOption =
  | { kind: "scoped"; id: string; href: string; community: string }
  | { kind: "community"; id: string; href: string; group: SuggestGroup; name: string; isNsfw: boolean; memberCount: number }
  | { kind: "user"; id: string; href: string; group: SuggestGroup; username: string; name: string | null; image: string | null }
  | { kind: "post"; id: string; href: string; group: SuggestGroup; title: HighlightSegment[]; communityName: string }
  | { kind: "all"; id: string; href: string };

const plain = (segments: HighlightSegment[]) => segments.map((s) => s.text).join("");

/**
 * Every row in display order: the community scope (on a community page),
 * then communities, people and posts, then "See all results".
 */
export function suggestOptions(
  q: string,
  community: string | null,
  data: SearchSuggestions | null
): SuggestOption[] {
  const options: SuggestOption[] = [];
  if (community) options.push({ kind: "scoped", id: "scoped", href: searchHref(q, community), community });
  if (data) {
    for (const c of data.communities) {
      options.push({ kind: "community", id: `c:${c.name}`, href: `/communities/${c.name}`, group: "communities", ...c });
    }
    for (const u of data.users) {
      options.push({ kind: "user", id: `u:${u.username}`, href: `/u/${u.username}`, group: "users", ...u });
    }
    for (const p of data.posts) {
      options.push({
        kind: "post",
        id: `p:${p.id}`,
        href: postPath(p.communityName, p.id, plain(p.title)),
        group: "posts",
        title: p.title,
        communityName: p.communityName,
      });
    }
  }
  options.push({ kind: "all", id: "all", href: searchHref(q) });
  return options;
}
