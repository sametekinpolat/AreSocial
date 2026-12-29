import type { CommunitySearchResults } from "@aresocial/shared/api";
import { offeredCommunityName } from "@aresocial/shared/validations/community";
import { normalizeSearchText, SEARCH_LIMITS } from "@aresocial/shared/validations/search";
import { prisma } from "@/lib/prisma";
import { realCommunity } from "@/lib/queries/community-visibility";
import { checkRateLimit, searchSuggestRateLimit } from "@/lib/rate-limit";
import { DIRECTORY_PAGE_SIZE, directorySelect, getJoinedAmong, toListItem } from "@/lib/services/communities";
import { fail, ok, type ServiceResult } from "@/lib/services/result";
import { inOrder, matchingCommunityIds, type SearchViewer } from "@/lib/services/search";

/**
 * The directory's search (#421): the best matches among every community, as
 * directory rows, and whether the name we would offer to create is free. The
 * name is looked up directly, so one held by a community that can't be shown
 * (deleted, #399) counts as taken too. Shares the quick search's limit.
 *
 * In its own file because the rate limits open a Redis connection when they are
 * imported, and scripts that import `communities.ts`, like the seeds, would then never end.
 */
export async function searchCommunities(text: string, { viewerId, ip }: SearchViewer): Promise<ServiceResult<CommunitySearchResults>> {
  const { success: allowed } = await checkRateLimit(searchSuggestRateLimit, viewerId ?? ip);
  if (!allowed) return fail("RATE_LIMITED", "You're searching very fast. Please wait a moment and try again.");

  const q = normalizeSearchText(text);
  if (q.length < SEARCH_LIMITS.queryMin) return ok("", { communities: [], more: false, nameCheck: null });

  const name = offeredCommunityName(q);
  const [matches, holder] = await Promise.all([
    matchingCommunityIds(q, DIRECTORY_PAGE_SIZE + 1),
    name ? prisma.community.findUnique({ where: { name }, select: { id: true } }) : null,
  ]);
  // The community with exactly that name always shows, even if its words didn't match.
  const ids = holder && !matches.includes(holder.id) ? [holder.id, ...matches] : matches;
  const shown = ids.slice(0, DIRECTORY_PAGE_SIZE);
  const [rows, joined] = await Promise.all([
    prisma.community.findMany({ where: { id: { in: shown }, ...realCommunity }, select: directorySelect }),
    viewerId ? getJoinedAmong(viewerId, shown) : [],
  ]);
  const joinedIds = new Set(joined);
  return ok("", {
    communities: inOrder(shown, rows).map((c) => toListItem(c, viewerId, joinedIds)),
    more: ids.length > shown.length,
    nameCheck: name ? { name, taken: holder !== null } : null,
  });
}
