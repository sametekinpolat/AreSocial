import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/format";
import { Prisma, PostStatus } from "@/generated/prisma/client";
import { CreatePostSchema, UpdatePostSchema } from "@aresocial/shared/validations/post";
import type { PostMediaInput } from "@aresocial/shared/validations/media";
import { findPostCards, visiblePostWhere } from "@/lib/queries/post-card";
import { activeRestrictionWhere } from "@/lib/services/restrictions";
import { bump, voteChange, type VoteValue } from "@/lib/services/votes";
import { fail, guard, invalid, ok, type ServiceResult } from "@/lib/services/result";
import type { FeedPostData } from "@/lib/services/types";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { MediaAttachError, attachPostImages, checkPostImages, removePostImages, replacePostImages } from "@/lib/media/post-images";
import { requestMediaRelocation, restrictMedia } from "@/lib/media/access";
import { ensureLinkPreview } from "@/lib/media/link-preview-store";

// ─── Reads ────────────────────────────────────────────────────────────────────

const FEED_PAGE_SIZE = 25;

/** Home feed: every visible post, pinned first, newest first. */
export async function getHomeFeed(viewerId: string | null): Promise<FeedPostData[]> {
  return findPostCards(
    {
      where: visiblePostWhere,
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: FEED_PAGE_SIZE,
    },
    viewerId
  );
}

export const COMMUNITY_POST_SORTS = ["new", "top", "controversial"] as const;
export type CommunityPostSort = (typeof COMMUNITY_POST_SORTS)[number];

const COMMUNITY_POST_ORDER: Record<CommunityPostSort, Prisma.PostOrderByWithRelationInput[]> = {
  new: [{ isPinned: "desc" }, { createdAt: "desc" }],
  top: [{ isPinned: "desc" }, { upvotes: "desc" }],
  controversial: [{ isPinned: "desc" }, { downvotes: "desc" }],
};

export function parseCommunityPostSort(raw: string | undefined): CommunityPostSort {
  return COMMUNITY_POST_SORTS.includes(raw as CommunityPostSort) ? (raw as CommunityPostSort) : "new";
}

export async function getCommunityPosts(
  communityId: string,
  sort: CommunityPostSort,
  viewerId: string | null
): Promise<FeedPostData[]> {
  return findPostCards(
    {
      where: { communityId, ...visiblePostWhere },
      orderBy: COMMUNITY_POST_ORDER[sort],
      take: FEED_PAGE_SIZE,
    },
    viewerId
  );
}

/** One visible post, shaped for a PostCard; `null` if missing or removed. */
export async function getPost(postId: string, viewerId: string | null): Promise<FeedPostData | null> {
  const [post] = await findPostCards({ where: { id: postId, ...visiblePostWhere }, take: 1 }, viewerId);
  return post ?? null;
}

/**
 * The author of a visible post the viewer can't see because they blocked
 * them, so the post page can offer to unblock; `null` otherwise.
 */
export async function getBlockedPostAuthor(postId: string, viewerId: string | null) {
  if (!viewerId) return null;
  const post = await prisma.post.findUnique({
    where: { id: postId, ...visiblePostWhere, user: { blocksReceived: { some: { blockerId: viewerId } } } },
    select: { user: { select: { id: true, username: true, name: true, email: true } } },
  });
  return post ? { id: post.user.id, handle: displayName(post.user, "user") } : null;
}

/** Just enough of a visible post to build its canonical URL. */
export async function getPostLocation(postId: string) {
  return prisma.post.findUnique({
    where: { id: postId, ...visiblePostWhere },
    select: { id: true, title: true, community: { select: { name: true } } },
  });
}

// ─── Writes ───────────────────────────────────────────────────────────────────

/** Fallback community for posts made without picking one. */
async function getOrCreateDemoCommunity(userId: string) {
  const existingCommunity = await prisma.community.findFirst({
    where: { isUserProfile: false },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (existingCommunity) return existingCommunity;

  return prisma.community.create({
    data: {
      name: "demo-feed",
      description: "Temporary community used for initial posting.",
      ownerId: userId,
    },
    select: { id: true },
  });
}

/**
 * `content` is the editor's JSON document (object or JSON string); `body` is
 * accepted as plain text from clients without the editor. `media` is one
 * `PostMediaInput` (see validations/media.ts).
 */
export type CreatePostInput = {
  title: unknown;
  content?: unknown;
  body?: unknown;
  /** The body's plain-text length on the client; see BODY_LOST_MESSAGE. */
  bodyLength?: unknown;
  media?: unknown;
  communityId?: unknown;
};

/** Prisma needs DbNull, not null, to clear a JSON column. */
function jsonContent(content: RichTextDoc | null) {
  return content ? (content as Prisma.InputJsonValue) : Prisma.DbNull;
}

export async function createPost(
  userId: string,
  input: CreatePostInput
): Promise<ServiceResult<{ postId: string }>> {
  const validated = CreatePostSchema.safeParse(input);
  if (!validated.success) return invalid(validated.error, "Post could not be created.");
  const { title, content, body, media, communityId } = validated.data;

  // Video processing is a follow-up of #31.
  if (media?.kind === "video") return fail("INVALID", "Video posts are coming soon.");
  // Photos were uploaded and processed beforehand (services/media.ts).
  if (media?.kind === "photos") {
    const problem = await checkPostImages(userId, media.uploadIds);
    if (problem) return fail("INVALID", problem);
  }

  return guard("createPost", "Something went wrong while saving the post.", async () => {
    let community: { id: string };
    if (communityId) {
      const membership = await prisma.communityMember.findUnique({
        where: { userId_communityId: { userId, communityId } },
        select: { communityId: true },
      });
      if (!membership) return fail("FORBIDDEN", "You are not a member of that community.");
      community = { id: communityId };
    } else {
      community = await getOrCreateDemoCommunity(userId);
    }

    const ban = await prisma.communityRestriction.findFirst({
      where: { communityId: community.id, userId, type: "BAN", ...activeRestrictionWhere() },
      select: { id: true },
    });
    if (ban) return fail("FORBIDDEN", "You are banned from this community.");

    // Link preview (#104): shared per URL and fetched by the worker. Posting
    // never waits for it or fails because of it.
    const linkPreviewId = await linkPreviewIdFor(media);

    // Interactive transaction so the self-vote and photos can reference the
    // new post. Self-vote does NOT count toward post karma (AC #58).
    let post: { id: string };
    try {
      post = await prisma.$transaction(async (tx) => {
        await tx.communityMember.upsert({
          where: { userId_communityId: { userId, communityId: community.id } },
          update: {},
          create: { userId, communityId: community.id },
        });

        const created = await tx.post.create({
          data: {
            title,
            body: body || null,
            content: jsonContent(content),
            linkUrl: media?.kind === "link" ? media.url : null,
            linkPreviewId,
            status: PostStatus.PUBLISHED,
            communityId: community.id,
            userId,
            upvotes: 1, // author self-vote
          },
          select: { id: true },
        });

        await tx.postVote.create({ data: { userId, postId: created.id, voteValue: 1 } });
        if (media?.kind === "photos") {
          await attachPostImages(tx, userId, created.id, media.uploadIds, media.captions);
        }
        return created;
      });
    } catch (error) {
      if (error instanceof MediaAttachError) return fail("CONFLICT", error.message);
      throw error;
    }

    return ok("Your post is now live in the feed.", { postId: post.id });
  });
}

/** Loads a live post and checks the user wrote it. */
async function findOwnPost(userId: string, postId: string, verb: "edit" | "delete") {
  if (!postId) return fail("NOT_FOUND", "Post could not be found.");
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { userId: true, isDeleted: true },
  });
  if (!post || post.isDeleted) return fail("NOT_FOUND", "Post could not be found.");
  if (post.userId !== userId) return fail("FORBIDDEN", `You are not allowed to ${verb} this post.`);
  return null;
}

/** Link preview row for a link post, or null (removed by the author, or none could be requested). */
async function linkPreviewIdFor(media: PostMediaInput | null | undefined): Promise<string | null> {
  if (media?.kind !== "link" || media.preview === false) return null;
  return ensureLinkPreview(media.url).then(
    (row) => row.id,
    (error) => {
      console.error("link preview: could not be requested", error);
      return null;
    }
  );
}

/**
 * Edits a post. Its media changes only when `media` is given: a link, the
 * full list of photos (kept ones by id, plus new uploads), or `null` for
 * none. Every edit records what the post said before (PostEditHistory);
 * removed photos become evidence (see replacePostImages).
 */
export async function updatePost(
  userId: string,
  postId: string,
  input: { title: unknown; content?: unknown; body?: unknown; bodyLength?: unknown; media?: unknown }
): Promise<ServiceResult> {
  // Same order as before: a missing id wins over invalid fields.
  if (!postId) return fail("NOT_FOUND", "Post could not be found.");
  const validated = UpdatePostSchema.safeParse(input);
  if (!validated.success) return invalid(validated.error, "Post could not be updated.");

  const denied = await findOwnPost(userId, postId, "edit");
  if (denied) return denied;

  const { title, content, body, media } = validated.data;
  const changesMedia = media !== undefined;
  if (changesMedia) {
    const post = await prisma.post.findUniqueOrThrow({ where: { id: postId }, select: { status: true } });
    if (post.status !== PostStatus.PUBLISHED) return fail("FORBIDDEN", "This post was removed, so its media can't be changed.");
  }
  if (media?.kind === "video") return fail("INVALID", "Video posts are coming soon.");
  if (media?.kind === "photos") {
    const attached = await prisma.media.findMany({
      where: { postId, purpose: "POST_IMAGE", id: { in: media.uploadIds } },
      select: { id: true },
    });
    const kept = new Set(attached.map((m) => m.id));
    const added = media.uploadIds.filter((id) => !kept.has(id));
    const problem = added.length ? await checkPostImages(userId, added) : null;
    if (problem) return fail("INVALID", problem);
  }

  return guard("updatePost", "Something went wrong while updating the post.", async () => {
    const linkPreviewId = changesMedia ? await linkPreviewIdFor(media) : undefined;
    try {
      await prisma.$transaction(async (tx) => {
        const before = await tx.post.findUniqueOrThrow({
          where: { id: postId },
          select: { title: true, body: true, linkUrl: true },
        });
        await tx.postEditHistory.create({
          data: { postId, previousTitle: before.title, previousBody: before.body, previousLinkUrl: before.linkUrl },
        });
        await tx.post.update({
          where: { id: postId },
          data: {
            title,
            body: body || null,
            content: jsonContent(content),
            ...(changesMedia ? { linkUrl: media?.kind === "link" ? media.url : null, linkPreviewId } : {}),
          },
        });
        if (media?.kind === "photos") await replacePostImages(tx, userId, postId, media.uploadIds, media.captions);
        else if (changesMedia) await removePostImages(tx, postId);
      });
    } catch (error) {
      if (error instanceof MediaAttachError) return fail("CONFLICT", error.message);
      throw error;
    }
    return ok("Post updated.");
  });
}

export async function deletePost(userId: string, postId: string): Promise<ServiceResult> {
  const denied = await findOwnPost(userId, postId, "delete");
  if (denied) return denied;

  return guard("deletePost", "Something went wrong while deleting the post.", async () => {
    // The author's own deletion: only global moderators may still see the photos.
    const hidden = await prisma.$transaction(async (tx) => {
      await tx.post.update({ where: { id: postId }, data: { isDeleted: true, status: PostStatus.REMOVED } });
      return restrictMedia(tx, { postId }, "ADMINS");
    });
    requestMediaRelocation(hidden);
    return ok("Post deleted.");
  });
}

/** Up/down vote; voting the same way again removes the vote. */
export async function votePost(
  userId: string,
  postId: string,
  value: VoteValue
): Promise<ServiceResult<{ communityName: string; title: string }>> {
  const post = await prisma.post.findUnique({
    where: { id: postId, ...visiblePostWhere },
    select: { userId: true, title: true, community: { select: { name: true } } },
  });
  if (!post) return fail("NOT_FOUND", "Post not found.");

  const existing = await prisma.postVote.findUnique({
    where: { userId_postId: { userId, postId } },
    select: { voteValue: true },
  });
  const change = voteChange(existing?.voteValue, value);
  const key = { userId_postId: { userId, postId } };

  return guard("votePost", "Something went wrong.", async () => {
    const ops: Prisma.PrismaPromise<unknown>[] = [
      change.kind === "create"
        ? prisma.postVote.create({ data: { userId, postId, voteValue: value } })
        : change.kind === "update"
          ? prisma.postVote.update({ where: key, data: { voteValue: value } })
          : prisma.postVote.delete({ where: key }),
      prisma.post.update({
        where: { id: postId },
        data: { upvotes: bump(change.up), downvotes: bump(change.down) },
      }),
    ];
    // Self-votes never affect karma (AC #58).
    if (post.userId !== userId) {
      ops.push(
        prisma.user.update({
          where: { id: post.userId },
          data: { postKarma: { increment: change.karma } },
        })
      );
    }
    await prisma.$transaction(ops);

    return ok("Vote recorded.", { communityName: post.community.name, title: post.title });
  });
}
