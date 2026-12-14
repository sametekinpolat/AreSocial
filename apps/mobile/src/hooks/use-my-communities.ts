import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useSession } from "@/providers/session";

/** How many joined communities the sidebar lists, as on the web. */
export const SIDEBAR_COMMUNITIES = 15;

export const myCommunitiesKey = ["me", "communities"] as const;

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
