import type { Metadata } from "next";
import { auth } from "@/auth";
import { HomePageClient } from "@/components/home-page-client";
import { ProtectAccountPrompt } from "@/components/auth/protect-account-prompt";
import { datedPage } from "@/lib/dated";
import { getHomeFeedPage, getUpcomingEventPosts, parseHomeFeedSort } from "@/lib/services/posts";
import { getUserCommunities } from "@/lib/services/communities";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Home" };

/** How many events the "Upcoming events" box shows. */
const UPCOMING_EVENTS = 4;

export default async function HomePage({ searchParams }: { searchParams: Promise<{ sort?: string | string[] }> }) {
  const [session, params] = await Promise.all([auth(), searchParams]);
  const viewerId = session?.user?.id ?? null;
  const sort = parseHomeFeedSort(params.sort);

  const [feed, upcoming, joinedCommunities] = await Promise.all([
    datedPage(() => getHomeFeedPage(viewerId, null, sort)),
    sort === "events" ? null : getUpcomingEventPosts(viewerId, UPCOMING_EVENTS),
    viewerId ? getUserCommunities(viewerId, undefined, { postable: true }) : Promise.resolve([]),
  ]);

  const firstPage = feed.ok ? feed.data : { items: [], nextCursor: null };
  return (
    <HomePageClient
      sort={sort}
      feed={firstPage}
      // The Events tab has them already.
      upcoming={upcoming ?? firstPage.items.slice(0, UPCOMING_EVENTS)}
      joinedCommunities={joinedCommunities}
      notice={viewerId && <ProtectAccountPrompt userId={viewerId} />}
    />
  );
}
