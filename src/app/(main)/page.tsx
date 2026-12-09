import { auth } from "@/auth";
import { HomePageClient } from "@/components/home-page-client";
import { prisma } from "@/lib/prisma";
import { findPostCards, visiblePostWhere } from "@/lib/queries/post-card";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await auth();

  let joinedCommunities: { id: string; name: string }[] = [];
  if (session?.user?.id) {
    const memberships = await prisma.communityMember.findMany({
      where: { userId: session.user.id, community: { isUserProfile: false } },
      include: { community: { select: { id: true, name: true } } },
      orderBy: { joinedAt: "desc" },
    });
    joinedCommunities = memberships.map((m) => ({
      id: m.community.id,
      name: m.community.name,
    }));
  }

  const feedPosts = await findPostCards(
    {
      where: visiblePostWhere,
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: 25,
    },
    session?.user?.id
  );

  return <HomePageClient posts={feedPosts} joinedCommunities={joinedCommunities} />;
}
