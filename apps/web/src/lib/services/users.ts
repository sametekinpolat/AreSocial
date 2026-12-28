import { prisma } from "@/lib/prisma";
import { getProfileBadges } from "@/lib/services/badges";
import { isUsernameRetired } from "@/lib/services/retired-usernames";
import type { Prisma } from "@/generated/prisma/client";
import { displayName } from "@/lib/format";
import { previewTextOf } from "@/lib/preview-text";
import { decodeCursor, encodeCursor } from "@/lib/pagination";
import { visibleCommentWhere, visiblePostWhere } from "@/lib/queries/post-card";
import { ACCOUNT_BEING_DELETED } from "@aresocial/shared/validations/account-deletion";
import { hasBlocked, isBlockedBy } from "@/lib/services/blocks";
import { getUserPostsPage } from "@/lib/services/posts";
import { fail, ok, type ServiceResult } from "@/lib/services/result";
import type { Page, ProfileComment, UserProfileResponse } from "@aresocial/shared/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import { getJoinedAmong } from "@/lib/services/communities";
import { onboardingOf } from "@/lib/services/mobile-auth";
import { usernameSchema } from "@aresocial/shared/validations/auth";
import { profileHiddenMessage, type ProfileSection } from "@aresocial/shared/validations/profile-privacy";
import { getProfileVisibility, type ProfileVisibility } from "@/lib/services/profile-privacy";
import { realCommunity } from "@/lib/queries/community-visibility";

const COMMENTS_PAGE_SIZE = 20;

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
  return { status: existing || (await isUsernameRetired(username)) ? "taken" : "available", username };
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
      // #144: waiting for deletion. The profile shows only a placeholder.
      deletionScheduledAt: true,
    },
  });
}

export type ProfileUser = NonNullable<Awaited<ReturnType<typeof findProfileUser>>>;

/** A comment on a profile: visible, not deleted, on a visible post. */
const visibleCommentsOf = (userId: string) =>
  ({ userId, ...visibleCommentWhere, post: visiblePostWhere }) satisfies Prisma.CommentWhereInput;

const profileCommentSelect = {
  id: true,
  body: true,
  previewText: true,
  upvotes: true,
  downvotes: true,
  createdAt: true,
  user: { select: { image: true } },
  post: { select: { id: true, title: true, community: { select: { name: true } } } },
} satisfies Prisma.CommentSelect;

function toProfileComment(c: Prisma.CommentGetPayload<{ select: typeof profileCommentSelect }>): ProfileComment {
  return {
    id: c.id,
    body: previewTextOf(c),
    score: c.upvotes - c.downvotes,
    createdAt: c.createdAt.toISOString(),
    postId: c.post.id,
    postTitle: c.post.title,
    communityName: c.post.community.name,
    // Profiles of hidden accounts aren't served at all, so the owner is listed.
    authorImage: c.user.image,
  };
}

/**
 * A profile's header, stats, communities and moderated communities: what
 * the web page and `GET /api/v1/users/{username}` share (#163). Lists the
 * user hid from this viewer (#317) come back empty, with a `null` count.
 */
export async function getProfileOverview(
  user: ProfileUser,
  viewerId: string | null,
  visibility?: ProfileVisibility,
  blocked?: boolean
) {
  const { hidden, hiddenFromOthers } = visibility ?? (await getProfileVisibility(user.id, viewerId));
  const [viewerHasBlocked, postCount, commentCount, memberships, moderations, badges] = await Promise.all([
    blocked ?? hasBlocked(viewerId, user.id),
    hidden.posts ? null : prisma.post.count({ where: { userId: user.id, ...visiblePostWhere } }),
    hidden.comments ? null : prisma.comment.count({ where: visibleCommentsOf(user.id) }),
    hidden.communities
      ? null
      : prisma.communityMember.findMany({
          where: { userId: user.id, community: realCommunity },
          orderBy: { joinedAt: "desc" },
          select: {
            community: {
              select: { id: true, name: true, description: true, isNsfw: true, memberCount: true },
            },
          },
        }),
    prisma.communityModerator.findMany({
      where: { userId: user.id, community: realCommunity },
      select: { community: { select: { name: true, ownerId: true } } },
    }),
    getProfileBadges(user.id),
  ]);

  // Which of these communities the viewer is in, for the Join buttons.
  const communityIds = (memberships ?? []).map((m) => m.community.id);
  const isOwnProfile = viewerId === user.id;
  const viewerJoinedIds = isOwnProfile
    ? communityIds
    : viewerId
      ? await getJoinedAmong(viewerId, communityIds)
      : [];

  return {
    user: {
      id: user.id,
      username: user.username ?? displayName(user),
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
    /** Lists the user hid from this viewer (#317): show the "made their … private" message instead. */
    hidden,
    /** Lists hidden from others that this viewer (the owner or a global moderator) still sees. */
    hiddenFromOthers,
    stats: { posts: postCount, comments: commentCount, communities: memberships?.length ?? null },
    communities: (memberships ?? []).map(({ community: c }) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      isNsfw: c.isNsfw,
      memberCount: c.memberCount,
    })),
    moderates: moderations.map((m) => ({
      name: m.community.name,
      role: m.community.ownerId === user.id ? ("owner" as const) : ("moderator" as const),
    })),
    /** Staff title, global moderator and team badges, in display order (#138). */
    badges,
  };
}

const EMPTY_PAGE = { items: [], nextCursor: null };

/**
 * Everything the profile page shows about `user` (from `findProfileUser`),
 * with the first batch of posts and comments (#362). Both are empty when the
 * user hid them from the viewer or the viewer blocked the user.
 */
export async function getUserProfile(user: ProfileUser, viewerId: string | null) {
  const [visibility, blocked] = await Promise.all([getProfileVisibility(user.id, viewerId), hasBlocked(viewerId, user.id)]);
  const { hidden } = visibility;
  const [overview, posts, comments] = await Promise.all([
    getProfileOverview(user, viewerId, visibility, blocked),
    hidden.posts || blocked ? null : getUserPostsPage(user.id, viewerId),
    hidden.comments || blocked ? null : getUserCommentsPage(user.id),
  ]);
  return {
    ...overview,
    posts: posts?.ok ? posts.data : EMPTY_PAGE,
    comments: comments?.ok ? comments.data : EMPTY_PAGE,
  };
}

/**
 * The profile `username` names, as the viewer may see it, for the API:
 * `null` when there's no such account or its owner blocked the viewer (the
 * web says "This account isn't available"; the API answers 404).
 */
async function visibleProfileUser(
  username: string,
  viewerId: string | null
): Promise<ServiceResult<ProfileUser>> {
  const user = await findProfileUser(username);
  if (!user || (await isBlockedBy(viewerId, user.id))) return fail("NOT_FOUND", PROFILE_NOT_FOUND);
  // #144: same 404, with the message clients show as "being deleted".
  if (user.deletionScheduledAt) return fail("NOT_FOUND", ACCOUNT_BEING_DELETED);
  return ok("", user);
}

const PROFILE_NOT_FOUND = "This account doesn't exist or isn't available.";

/** `403 HIDDEN_BY_USER` (#317) when the user hid this list from the viewer, so it never reads as "no activity". */
async function hiddenFromViewer(user: ProfileUser, viewerId: string | null, section: ProfileSection) {
  const { hidden } = await getProfileVisibility(user.id, viewerId);
  return hidden[section] ? fail("HIDDEN_BY_USER", profileHiddenMessage(user.username ?? displayName(user), section)) : null;
}

/** `GET /api/v1/users/{username}` (#163). */
export async function getProfileForApi(
  username: string,
  viewerId: string | null
): Promise<ServiceResult<UserProfileResponse>> {
  const found = await visibleProfileUser(username, viewerId);
  if (!found.ok) return found;
  const user = found.data;
  const {
    user: u,
    isOwnProfile,
    viewerHasBlocked,
    viewerJoinedIds,
    hidden,
    hiddenFromOthers,
    stats,
    communities,
    moderates,
    badges,
  } = await getProfileOverview(user, viewerId);
  const joined = new Set(viewerJoinedIds);
  return ok("Profile loaded.", {
    user: {
      id: u.id,
      username: u.username,
      name: u.displayName,
      image: u.image,
      bannerImageUrl: u.bannerImageUrl,
      postKarma: u.postKarma,
      commentKarma: u.commentKarma,
      createdAt: u.createdAt,
    },
    isOwnProfile,
    viewerHasBlocked,
    hidden,
    hiddenFromOthers,
    stats,
    communities: communities.map((c) => ({ ...c, viewerIsMember: joined.has(c.id) })),
    moderates,
    badges,
  });
}

/**
 * `GET /api/v1/users/{username}/posts` (#163): newest first, in pages. Empty
 * when the viewer blocked them, like the web.
 */
export async function getProfilePostsPage(
  username: string,
  viewerId: string | null,
  cursor?: string | null
): Promise<ServiceResult<Page<FeedPostData>>> {
  const found = await visibleProfileUser(username, viewerId);
  if (!found.ok) return found;
  const user = found.data;
  const hiddenPosts = await hiddenFromViewer(user, viewerId, "posts");
  if (hiddenPosts) return hiddenPosts;
  if (await hasBlocked(viewerId, user.id)) return ok("Posts loaded.", EMPTY_PAGE);
  return getUserPostsPage(user.id, viewerId, cursor);
}

/** `GET /api/v1/users/{username}/comments` (#163): newest first, in pages. */
export async function getProfileCommentsPage(
  username: string,
  viewerId: string | null,
  rawCursor?: string | null
): Promise<ServiceResult<Page<ProfileComment>>> {
  const found = await visibleProfileUser(username, viewerId);
  if (!found.ok) return found;
  const user = found.data;
  const hiddenComments = await hiddenFromViewer(user, viewerId, "comments");
  if (hiddenComments) return hiddenComments;
  if (await hasBlocked(viewerId, user.id)) return ok("Comments loaded.", EMPTY_PAGE);
  return getUserCommentsPage(user.id, rawCursor);
}

/** A user's visible comments, newest first. Callers check first that the viewer may see them. */
async function getUserCommentsPage(userId: string, rawCursor?: string | null): Promise<ServiceResult<Page<ProfileComment>>> {
  const scope = `user-comments:${userId}`;
  const cursor = decodeCursor(rawCursor, scope, "date");
  if (cursor === "invalid") return fail("INVALID", "That page link is not valid. Reload the profile and try again.");
  const rows = await prisma.comment.findMany({
    where: {
      AND: [
        visibleCommentsOf(userId),
        cursor ? { OR: [{ createdAt: { lt: cursor.value } }, { createdAt: cursor.value, id: { lt: cursor.id } }] } : {},
      ],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: COMMENTS_PAGE_SIZE + 1,
    select: profileCommentSelect,
  });
  const items = rows.slice(0, COMMENTS_PAGE_SIZE).map(toProfileComment);
  const last = items.at(-1);
  const nextCursor =
    rows.length > COMMENTS_PAGE_SIZE && last ? encodeCursor({ scope, value: last.createdAt, id: last.id }) : null;
  return ok("Comments loaded.", { items, nextCursor });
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
