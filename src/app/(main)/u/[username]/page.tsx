import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { findPostCards, visiblePostWhere } from "@/lib/queries/post-card";
import { UserProfileClient } from "@/components/user-profile-client";

export const dynamic = "force-dynamic";

type Params = Promise<{ username: string }>;

export async function generateMetadata({ params }: { params: Params }) {
  const { username } = await params;
  return { title: `u/${username}` };
}

export default async function UserProfilePage({ params }: { params: Params }) {
  const { username } = await params;

  const user = await prisma.user.findFirst({
    where: { username },
    select: {
      id: true,
      username: true,
      name: true,
      image: true,
      bannerImageUrl: true,
      postKarma: true,
      commentKarma: true,
      createdAt: true,
    },
  });
  if (!user) notFound();

  const session = await auth();
  const viewerId = session?.user?.id ?? null;
  const visibleComment = { userId: user.id, isDeleted: false, post: visiblePostWhere };

  const [posts, comments, postCount, commentCount, memberships, moderations] = await Promise.all([
    findPostCards(
      { where: { userId: user.id, ...visiblePostWhere }, orderBy: { createdAt: "desc" }, take: 20 },
      viewerId
    ),
    prisma.comment.findMany({
      where: visibleComment,
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        body: true,
        upvotes: true,
        downvotes: true,
        createdAt: true,
        post: { select: { id: true, title: true, community: { select: { name: true } } } },
      },
    }),
    prisma.post.count({ where: { userId: user.id, ...visiblePostWhere } }),
    prisma.comment.count({ where: visibleComment }),
    prisma.communityMember.findMany({
      where: { userId: user.id, community: { isUserProfile: false } },
      orderBy: { joinedAt: "desc" },
      select: {
        community: {
          select: { id: true, name: true, description: true, isNsfw: true, _count: { select: { members: true } } },
        },
      },
    }),
    prisma.communityModerator.findMany({
      where: { userId: user.id, community: { isUserProfile: false } },
      select: { community: { select: { name: true, ownerId: true } } },
    }),
  ]);

  // Which of these communities the viewer is in, for the Join buttons.
  const communityIds = memberships.map((m) => m.community.id);
  const viewerJoinedIds =
    viewerId === user.id
      ? communityIds
      : viewerId && communityIds.length > 0
        ? (
            await prisma.communityMember.findMany({
              where: { userId: viewerId, communityId: { in: communityIds } },
              select: { communityId: true },
            })
          ).map((m) => m.communityId)
        : [];

  return (
    <UserProfileClient
      user={{
        id: user.id,
        username: user.username ?? user.name ?? "unknown",
        displayName: user.name,
        image: user.image,
        bannerImageUrl: user.bannerImageUrl,
        postKarma: user.postKarma,
        commentKarma: user.commentKarma,
        createdAt: user.createdAt.toISOString(),
      }}
      isOwnProfile={viewerId === user.id}
      viewerJoinedIds={viewerJoinedIds}
      stats={{ posts: postCount, comments: commentCount, communities: memberships.length }}
      posts={posts}
      comments={comments.map((c) => ({
        id: c.id,
        body: c.body,
        score: c.upvotes - c.downvotes,
        createdAt: c.createdAt.toISOString(),
        postId: c.post.id,
        postTitle: c.post.title,
        communityName: c.post.community.name,
      }))}
      communities={memberships.map(({ community: c }) => ({
        id: c.id,
        name: c.name,
        description: c.description,
        isNsfw: c.isNsfw,
        memberCount: c._count.members,
      }))}
      moderates={moderations.map((m) => ({
        name: m.community.name,
        role: m.community.ownerId === user.id ? ("owner" as const) : ("moderator" as const),
      }))}
    />
  );
}
