import type { QueryClient } from "@tanstack/react-query";
import { myCommunitiesKey } from "@/hooks/use-my-communities";

/** Puts an old "My communities" list in the cache, shown nowhere. Returns what loads it again. */
export function cacheMyCommunities(client: QueryClient) {
  const load = jest.fn().mockResolvedValue([{ id: "c1", name: "cs_students" }]);
  client.setQueryDefaults(myCommunitiesKey, { queryFn: load });
  client.setQueryData(myCommunitiesKey, []);
  return load;
}
