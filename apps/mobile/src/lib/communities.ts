import type { CommunityListItem } from "@aresocial/shared/api";
import { COMMUNITY_SEARCH } from "@aresocial/shared/communities";

export type DirectoryView = "popular" | "new" | "joined";

const SORTERS: Record<Exclude<DirectoryView, "joined">, (a: CommunityListItem, b: CommunityListItem) => number> = {
  popular: (a, b) => b.memberCount - a.memberCount || b.postCount - a.postCount,
  new: (a, b) => b.createdAt.localeCompare(a.createdAt),
};

/** Orders the directory like the web's communities page. */
export function visibleCommunities(all: CommunityListItem[], view: DirectoryView) {
  if (view === "joined") return all.filter((c) => c.isMember).sort(SORTERS.popular);
  return [...all].sort(SORTERS[view]);
}

/** Search results as list rows (#421), a string being a heading: on Joined, yours come before the others. */
export function searchRows(found: CommunityListItem[], view: DirectoryView): (string | CommunityListItem)[] {
  if (view !== "joined") return found;
  const yours = found.filter((c) => c.isMember);
  const others = found.filter((c) => !c.isMember);
  return [...(yours.length ? [COMMUNITY_SEARCH.yours, ...yours] : []), ...(others.length ? [COMMUNITY_SEARCH.others, ...others] : [])];
}
