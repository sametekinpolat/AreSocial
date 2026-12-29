import type { CommunityListItem } from "@aresocial/shared/api";
import { COMMUNITY_SEARCH } from "@aresocial/shared/communities";
import type { CommunityDirectorySort } from "@aresocial/shared/validations/api";

export type DirectoryView = CommunityDirectorySort | "joined";

/** Search results as list rows (#421), a string being a heading: on Joined, yours come before the others. */
export function searchRows(found: CommunityListItem[], view: DirectoryView): (string | CommunityListItem)[] {
  if (view !== "joined") return found;
  const yours = found.filter((c) => c.isMember);
  const others = found.filter((c) => !c.isMember);
  return [...(yours.length ? [COMMUNITY_SEARCH.yours, ...yours] : []), ...(others.length ? [COMMUNITY_SEARCH.others, ...others] : [])];
}
