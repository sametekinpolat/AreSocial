import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/format";
import { NO_USER, findPostCards, visiblePostWhere } from "@/lib/queries/post-card";
import type { CommentData } from "@/lib/comments";
import { PostPageClient } from "@/components/post/post-page-client";

export const dynamic = "force-dynamic";

type Params = Promise<{ name: string; id: string; slug: string }>;

// `name` and `slug` are only in the URL for readability; `id` is the lookup key.
const findPost = cache(async (id: string, viewerId: string | null) => {
  const [post] = await findPostCards({ where: { id, ...visiblePostWhere }, take: 1 }, viewerId);
  return post ?? null;
});

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const session = await auth();
  const post = await findPost(id, session?.user?.id ?? null);
  return post ? { title: `${post.title} · c/${post.communityName}` } : {};
}

export default async function PostPage({ params }: { params: Params }) {
  const { id } = await params;
  const session = await auth();
  const viewerId = session?.user?.id ?? null;
  const viewer = viewerId ?? NO_USER;

  const post = await findPost(id, viewerId);
  if (!post) notFound();

  const [community, rawComments, blocked, membership, viewerUser] = await Promise.all([
    prisma.community.findUnique({
      where: { name: post.communityName },
      select: {
        id: true,
        name: true,
        description: true,
        createdAt: true,
        _count: { select: { members: true } },
        rules: {
          orderBy: { displayOrder: "asc" },
          select: { id: true, title: true, description: true },
        },
      },
    }),
    prisma.comment.findMany({
      where: { postId: post.id },
      select: {
        id: true,
        body: true,
        isPinned: true,
        isDeleted: true,
        removedByMod: true,
        upvotes: true,
        downvotes: true,
        createdAt: true,
        parentCommentId: true,
        userId: true,
        user: {
          select: { username: true, name: true, email: true, postKarma: true, commentKarma: true },
        },
        votes: { where: { userId: viewer }, select: { voteValue: true } },
        saves: { where: { userId: viewer }, select: { savedAt: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    viewerId
      ? prisma.userBlock.findMany({ where: { blockerId: viewerId }, select: { blockedId: true } })
      : Promise.resolve([]),
    viewerId
      ? prisma.communityMember.findFirst({
          where: { userId: viewerId, community: { name: post.communityName } },
          select: { userId: true },
        })
      : Promise.resolve(null),
    viewerId
      ? prisma.user.findUnique({ where: { id: viewerId }, select: { username: true, name: true, email: true } })
      : Promise.resolve(null),
  ]);

  if (!community) notFound();

  const blockedIds = new Set(blocked.map((b) => b.blockedId));
  const comments: CommentData[] = rawComments.map((c) => ({
    id: c.id,
    body: c.isDeleted ? null : c.body,
    isPinned: c.isPinned,
    isDeleted: c.isDeleted,
    removedByMod: c.removedByMod,
    upvotes: c.upvotes,
    downvotes: c.downvotes,
    createdAt: c.createdAt.toISOString(),
    parentCommentId: c.parentCommentId,
    authorId: c.userId,
    authorHandle: displayName(c.user, "deleted"),
    authorKarma: c.user.postKarma + c.user.commentKarma,
    myVote: (c.votes[0]?.voteValue ?? null) as 1 | -1 | null,
    isSaved: c.saves.length > 0,
    isHidden: blockedIds.has(c.userId),
  }));

  return (
    <PostPageClient
      post={post}
      comments={comments}
      community={{
        id: community.id,
        name: community.name,
        description: community.description,
        createdAt: community.createdAt.toISOString(),
        memberCount: community._count.members,
        rules: community.rules,
      }}
      isMember={!!membership}
      currentUserId={viewerId}
      viewerHandle={viewerUser ? displayName(viewerUser, "you") : null}
    />
  );
}
