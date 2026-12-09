import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { CommunityPageClient } from "@/components/communities/community-page-client";
import { getCommunityOverview } from "@/lib/services/communities";
import { getCommunityPosts, parseCommunityPostSort } from "@/lib/services/posts";
import { getUpcomingEvents } from "@/lib/services/events";

export const dynamic = "force-dynamic";

type Params = Promise<{ name: string }>;
type SearchParams = Promise<{ sort?: string }>;

export default async function CommunityPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { name } = await params;
  const currentSort = parseCommunityPostSort((await searchParams).sort);

  const session = await auth();
  const viewerId = session?.user?.id ?? null;

  const overview = await getCommunityOverview(name, viewerId);
  if (!overview) notFound();
  const { community, moderators, viewer } = overview;

  const [posts, events] = await Promise.all([
    getCommunityPosts(community.id, currentSort, viewerId),
    getUpcomingEvents(community.id, viewerId),
  ]);

  return (
    <CommunityPageClient
      community={community}
      posts={posts}
      moderators={moderators}
      events={events}
      isMember={viewer.isMember}
      canManageSettings={viewer.canManageSettings}
      canManagePosts={viewer.canManagePosts}
      hasModerationAccess={viewer.hasModerationAccess}
      currentSort={currentSort}
      currentUserId={viewerId}
    />
  );
}
