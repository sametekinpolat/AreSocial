import { auth } from "@/auth";
import { CommunitiesPageClient } from "@/components/communities/communities-page-client";
import { listCommunitiesPage, listJoinedCommunities } from "@/lib/services/communities";

export const dynamic = "force-dynamic";

export const metadata = { title: "Communities" };

const EMPTY = { items: [], nextCursor: null };

export default async function CommunitiesPage() {
  const session = await auth();
  const viewerId = session?.user?.id ?? null;
  // First page of each view (#207); "Load more" fetches the rest.
  const [popular, newest, joined] = await Promise.all([
    listCommunitiesPage(viewerId, "popular"),
    listCommunitiesPage(viewerId, "new"),
    viewerId ? listJoinedCommunities(viewerId) : Promise.resolve([]),
  ]);

  return (
    <CommunitiesPageClient
      initial={{ popular: popular.ok ? popular.data : EMPTY, new: newest.ok ? newest.data : EMPTY }}
      joined={joined}
    />
  );
}
