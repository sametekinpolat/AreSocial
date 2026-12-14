import type { CommunityListItem } from "@aresocial/shared/api";
import { COMMUNITY_LIMITS } from "@aresocial/shared/validations/community";

const { nameMin, nameMax, namePattern } = COMMUNITY_LIMITS;

/** Turns free text ("Trail Running!") into a valid name ("Trail_Running"), like the web's form. */
export function toCommunityName(text: string) {
  return text.trim().replace(/\s+/g, "_").replace(/\W/g, "").slice(0, nameMax);
}

/** What's wrong with a name as typed, or `null`; same rules and words as the web's form. */
export function nameProblem(name: string) {
  if (!name) return null;
  if (!namePattern.test(name)) return "Only letters, numbers and underscores.";
  if (name.length < nameMin) return `At least ${nameMin} characters.`;
  return null;
}

export type DirectoryView = "popular" | "new" | "joined";

const SORTERS: Record<Exclude<DirectoryView, "joined">, (a: CommunityListItem, b: CommunityListItem) => number> = {
  popular: (a, b) => b.memberCount - a.memberCount || b.postCount - a.postCount,
  new: (a, b) => b.createdAt.localeCompare(a.createdAt),
};

/** Filters and orders the directory like the web's communities page. */
export function visibleCommunities(all: CommunityListItem[], view: DirectoryView, query: string) {
  const q = query.trim().toLowerCase();
  const matches = all.filter((c) => !q || c.name.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q));
  if (view === "joined") return matches.filter((c) => c.isMember).sort(SORTERS.popular);
  return [...matches].sort(SORTERS[view]);
}
