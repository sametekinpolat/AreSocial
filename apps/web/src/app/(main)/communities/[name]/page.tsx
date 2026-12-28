import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { CommunityPageClient } from "@/components/communities/community-page-client";
import { getCommunityMeta, getCommunityOverview } from "@/lib/services/communities";
import { dated, datedPage, readDated } from "@/lib/dated";
import { formatCount } from "@/lib/format";
import { getCommunityPostsPage, parseCommunityPostSort } from "@/lib/services/posts";
import { getUpcomingEvents } from "@/lib/services/events";

export const dynamic = "force-dynamic";

type Params = Promise<{ name: string }>;
type SearchParams = Promise<{ sort?: string; flair?: string }>;

/** "c/cs_students · AreSocial", and a link preview with the description. */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const community = await getCommunityMeta((await params).name);
  if (!community) return { title: "Community not found" };
  const title = `c/${community.name}`;
  const members = `${formatCount(community.memberCount)} ${community.memberCount === 1 ? "member" : "members"}`;
  const description = community.description ? `${community.description} · ${members}` : `A community on AreSocial · ${members}`;
  return {
    title,
    description,
    openGraph: { type: "website", siteName: "AreSocial", title, description },
    twitter: { card: "summary", title, description },
  };
}

export default async function CommunityPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { name } = await params;
  const query = await searchParams;
  const currentSort = parseCommunityPostSort(query.sort);

  const session = await auth();
  const viewerId = session?.user?.id ?? null;

  const overview = await getCommunityOverview(name, viewerId);
  if (!overview) notFound();
  const { community, moderators, viewer } = overview;
  // ?flair= (#320): one of the community's flairs, otherwise every post.
  const currentFlair = community.flairs.find((f) => f.id === query.flair)?.id ?? null;

  const [feed, events] = await Promise.all([
    datedPage(() => getCommunityPostsPage(community.id, currentSort, viewerId, null, currentFlair)),
    readDated(() => getUpcomingEvents(community.id, viewerId)),
  ]);

  return (
    <CommunityPageClient
      community={community}
      feed={feed.ok ? feed.data : { items: [], nextCursor: null }}
      moderators={moderators}
      events={dated(events.value, events.asOf)}
      isMember={viewer.isMember}
      isBanned={viewer.isBanned}
      canManageSettings={viewer.canManageSettings}
      canManagePosts={viewer.canManagePosts}
      hasModerationAccess={viewer.hasModerationAccess}
      currentSort={currentSort}
      currentFlair={currentFlair}
      currentUserId={viewerId}
    />
  );
}
