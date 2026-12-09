import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { CommunitiesPageClient } from "@/components/communities/communities-page-client";

export const dynamic = "force-dynamic";

export const metadata = { title: "Communities" };

export default async function CommunitiesPage() {
  const session = await auth();
  const userId = session?.user?.id;

  const [communities, memberships] = await Promise.all([
    prisma.community.findMany({
      where: { isUserProfile: false },
      include: {
        _count: { select: { members: true, posts: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
    userId
      ? prisma.communityMember.findMany({
          where: { userId, community: { isUserProfile: false } },
          select: { communityId: true },
        })
      : Promise.resolve([]),
  ]);

  return (
    <CommunitiesPageClient
      communities={communities.map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
        isNsfw: c.isNsfw,
        memberCount: c._count.members,
        postCount: c._count.posts,
        createdAt: c.createdAt.toISOString(),
      }))}
      joinedIds={memberships.map((m) => m.communityId)}
    />
  );
}
