import { useQuery, type QueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useSession } from "@/providers/session";

/** How many joined communities the sidebar lists, as on the web. */
export const SIDEBAR_COMMUNITIES = 15;

export const myCommunitiesKey = ["me", "communities"] as const;

/**
 * After any change to where you can post (#490). Reloads the list even while
 * nothing shows it, so the composer and the sidebar open with the new one.
 */
export const reloadMyCommunities = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({ queryKey: myCommunitiesKey, refetchType: "all" });

/** The sidebar's "My communities": nothing for guests. */
export function useMyCommunities() {
  const { status } = useSession();
  return useQuery({
    queryKey: myCommunitiesKey,
    queryFn: () => api.me.communities(),
    enabled: status === "signed-in",
    select: (communities) => communities.slice(0, SIDEBAR_COMMUNITIES),
  });
}
