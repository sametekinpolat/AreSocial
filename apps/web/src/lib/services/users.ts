import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/format";
import { findPostCards, visiblePostWhere } from "@/lib/queries/post-card";
import { hasBlocked } from "@/lib/services/blocks";
import { getJoinedAmong } from "@/lib/services/communities";
import { onboardingOf } from "@/lib/services/mobile-auth";
import { usernameSchema } from "@aresocial/shared/validations/auth";

const PROFILE_PAGE_SIZE = 20;

export type UsernameCheck =
  | { status: "available"; username: string }
  | { status: "taken"; username: string }
  | { status: "invalid"; message: string };

/**
 * Whether a username can be chosen, by the same rules sign-up enforces:
 * an invalid name is never reported as available. `null` for an empty input.
 * The column is citext, so "Ada" and "ada" count as the same name.
 */
export async function checkUsername(input: string): Promise<UsernameCheck | null> {
  if (!input || input.trim() === "") return null;
  const parsed = usernameSchema.safeParse(input);
  if (!parsed.success) return { status: "invalid", message: parsed.error.issues[0].message };
  const username = parsed.data;
  const existing = await prisma.user.findUnique({ where: { username }, select: { id: true } });
  return { status: existing ? "taken" : "available", username };
}

/** How the user is shown in composers ("u/ada"); `null` for guests. */
export async function getViewerHandle(userId: string | null): Promise<string | null> {
  if (!userId) return null;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, username: true, name: true },
  });
  return user ? displayName(user, "you") : null;
}

/** The user a profile page is about; `null` if no one has that username. */
export async function findProfileUser(username: string) {
  return prisma.user.findFirst({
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
}

export type ProfileUser = NonNullable<Awaited<ReturnType<typeof findProfileUser>>>;

/** Everything the profile page shows about `user` (from `findProfileUser`). */
export async function getUserProfile(user: ProfileUser, viewerId: string | null) {
  const visibleComment = { userId: user.id, isDeleted: false, post: visiblePostWhere };

  const [viewerHasBlocked, posts, comments, postCount, commentCount, memberships, moderations] = await Promise.all([
    hasBlocked(viewerId, user.id),
    findPostCards(
      {
        where: { userId: user.id, ...visiblePostWhere },
        orderBy: { createdAt: "desc" },
        take: PROFILE_PAGE_SIZE,
      },
      viewerId
    ),
    prisma.comment.findMany({
      where: visibleComment,
      orderBy: { createdAt: "desc" },
      take: PROFILE_PAGE_SIZE,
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
  const isOwnProfile = viewerId === user.id;
  const viewerJoinedIds = isOwnProfile
    ? communityIds
    : viewerId
      ? await getJoinedAmong(viewerId, communityIds)
      : [];

  return {
    user: {
      id: user.id,
      username: user.username ?? user.name ?? "unknown",
      displayName: user.name,
      image: user.image,
      bannerImageUrl: user.bannerImageUrl,
      postKarma: user.postKarma,
      commentKarma: user.commentKarma,
      createdAt: user.createdAt.toISOString(),
    },
    isOwnProfile,
    /** The viewer blocked this user: the page shows none of their posts or comments. */
    viewerHasBlocked,
    viewerJoinedIds,
    stats: { posts: postCount, comments: commentCount, communities: memberships.length },
    posts,
    comments: (viewerHasBlocked ? [] : comments).map((c) => ({
      id: c.id,
      body: c.body,
      score: c.upvotes - c.downvotes,
      createdAt: c.createdAt.toISOString(),
      postId: c.post.id,
      postTitle: c.post.title,
      communityName: c.post.community.name,
    })),
    communities: memberships.map(({ community: c }) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      isNsfw: c.isNsfw,
      memberCount: c._count.members,
    })),
    moderates: moderations.map((m) => ({
      name: m.community.name,
      role: m.community.ownerId === user.id ? ("owner" as const) : ("moderator" as const),
    })),
  };
}

/** The signed-in account for `GET /api/v1/me` (#161); `null` if it no longer exists. */
export async function getMe(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      name: true,
      email: true,
      image: true,
      postKarma: true,
      commentKarma: true,
      createdAt: true,
      mustSetPassword: true,
      mustChooseUsername: true,
    },
  });
  if (!user) return null;
  const { mustSetPassword, mustChooseUsername, createdAt, ...profile } = user;
  return {
    user: { ...profile, createdAt: createdAt.toISOString() },
    onboarding: onboardingOf({ username: user.username, mustSetPassword, mustChooseUsername }),
  };
}

/** What onboarding still needs for this account; `null` if it no longer exists. */
export async function currentOnboarding(userId: string) {
  return (await getMe(userId))?.onboarding ?? null;
}
