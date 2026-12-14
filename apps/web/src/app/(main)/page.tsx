import type { Metadata } from "next";
import { auth } from "@/auth";
import { HomePageClient } from "@/components/home-page-client";
import { getHomeFeed } from "@/lib/services/posts";
import { getUserCommunities } from "@/lib/services/communities";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage() {
  const session = await auth();
  const viewerId = session?.user?.id ?? null;

  const [feedPosts, joinedCommunities] = await Promise.all([
    getHomeFeed(viewerId),
    viewerId ? getUserCommunities(viewerId, undefined, { postable: true }) : Promise.resolve([]),
  ]);

  return <HomePageClient posts={feedPosts} joinedCommunities={joinedCommunities} />;
}
