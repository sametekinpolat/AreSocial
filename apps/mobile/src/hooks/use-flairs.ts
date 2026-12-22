import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

/** Post flairs (#320): what a composer or a moderator can pick in a community. */

export const flairKeys = { choice: (name: string) => ["community-flairs", name.toLowerCase()] as const };

/**
 * The flairs `name` offers (active, in order) and whether new posts need one.
 * Off without a community; `data` is undefined while loading.
 */
export function useCommunityFlairs(name: string | null) {
  return useQuery({
    queryKey: flairKeys.choice(name ?? ""),
    queryFn: () => api.communities.settings.flairs(name!),
    enabled: !!name,
  });
}
