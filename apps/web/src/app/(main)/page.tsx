import type { Metadata } from "next";
import { auth } from "@/auth";
import { HomePageClient } from "@/components/home-page-client";
import { ProtectAccountPrompt } from "@/components/auth/protect-account-prompt";
import { datedPage } from "@/lib/dated";
import { getHomeFeedPage } from "@/lib/services/posts";
import { getUserCommunities } from "@/lib/services/communities";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage() {
  const session = await auth();
  const viewerId = session?.user?.id ?? null;

  const [feed, joinedCommunities] = await Promise.all([
    datedPage(() => getHomeFeedPage(viewerId)),
    viewerId ? getUserCommunities(viewerId, undefined, { postable: true }) : Promise.resolve([]),
  ]);

  const firstPage = feed.ok ? feed.data : { items: [], nextCursor: null };
  return (
    <HomePageClient
      feed={firstPage}
      joinedCommunities={joinedCommunities}
      notice={viewerId && <ProtectAccountPrompt userId={viewerId} />}
    />
  );
}
