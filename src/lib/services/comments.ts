import { prisma } from "@/lib/prisma";
import { NotificationType, type Prisma } from "@/generated/prisma/client";
import { COMMENT_LIMITS, CommentBodySchema } from "@/lib/validations/post";
import { displayName } from "@/lib/format";
import { NO_USER, visiblePostWhere } from "@/lib/queries/post-card";
import type { CommentData } from "@/lib/comments";
import { isBlockedBetween } from "@/lib/services/blocks";
import { activeRestrictionWhere } from "@/lib/services/restrictions";
import { bump, voteChange, type VoteValue } from "@/lib/services/votes";
import { fail, guard, invalid, ok, type ServiceResult } from "@/lib/services/result";
import { requestMediaRelocation, restrictMedia } from "@/lib/media/access";

/** Where a comment lives, so callers can refresh or link to its post. */
export type CommentLocation = { postId: string; postTitle: string; communityName: string };

const locationSelect = {
  postId: true,
  post: { select: { title: true, community: { select: { name: true } } } },
} satisfies Prisma.CommentSelect;

function toLocation(c: Prisma.CommentGetPayload<{ select: typeof locationSelect }>): CommentLocation {
  return { postId: c.postId, postTitle: c.post.title, communityName: c.post.community.name };
}

// ─── Reads ────────────────────────────────────────────────────────────────────

/**
 * Every comment on a post, flat and oldest first, with the viewer's vote,
 * save and block state. Build the reply tree with `buildCommentTree`.
 */
export async function getPostComments(postId: string, viewerId: string | null): Promise<CommentData[]> {
  const viewer = viewerId ?? NO_USER;
  const [rows, blocked] = await Promise.all([
    prisma.comment.findMany({
      where: { postId },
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
      ? prisma.userBlock.findMany({
          where: { OR: [{ blockerId: viewerId }, { blockedId: viewerId }] },
          select: { blockerId: true, blockedId: true },
        })
      : Promise.resolve([]),
  ]);

  // Blocked by the viewer: hidden, but they may reveal it. Blocked the
  // viewer: unavailable, sent without its text, votes or author (#89).
  const blockedIds = new Set(blocked.filter((b) => b.blockerId === viewerId).map((b) => b.blockedId));
  const blockedByIds = new Set(blocked.filter((b) => b.blockedId === viewerId).map((b) => b.blockerId));

  return rows.map((c): CommentData => {
    const base = {
      id: c.id,
      isPinned: c.isPinned,
      isDeleted: c.isDeleted,
      removedByMod: c.removedByMod,
      createdAt: c.createdAt.toISOString(),
      parentCommentId: c.parentCommentId,
    };
    if (blockedByIds.has(c.userId)) {
      return {
        ...base,
        body: null,
        upvotes: 0,
        downvotes: 0,
        authorId: "",
        authorHandle: "unavailable",
        authorKarma: 0,
        myVote: null,
        isSaved: false,
        isHidden: false,
        isUnavailable: true,
      };
    }
    return {
      ...base,
      body: c.isDeleted ? null : c.body,
      upvotes: c.upvotes,
      downvotes: c.downvotes,
      authorId: c.userId,
      authorHandle: displayName(c.user, "deleted"),
      authorKarma: c.user.postKarma + c.user.commentKarma,
      myVote: (c.votes[0]?.voteValue ?? null) as 1 | -1 | null,
      isSaved: c.saves.length > 0,
      isHidden: blockedIds.has(c.userId),
      isUnavailable: false,
    };
  });
}

// ─── Writes ───────────────────────────────────────────────────────────────────

export async function createComment(
  userId: string,
  input: { postId: string; body: unknown; parentCommentId?: string }
): Promise<ServiceResult<CommentLocation & { commentId: string }>> {
  const { postId, parentCommentId } = input;
  const validated = CommentBodySchema.safeParse({ body: input.body });
  if (!validated.success) return invalid(validated.error, "Invalid comment.");

  const post = await prisma.post.findUnique({
    where: { id: postId, ...visiblePostWhere },
    select: { title: true, userId: true, community: { select: { id: true, name: true } } },
  });
  if (!post) return fail("NOT_FOUND", "Post not found.");

  const restriction = await prisma.communityRestriction.findFirst({
    where: { communityId: post.community.id, userId, ...activeRestrictionWhere() },
    select: { type: true },
  });
  if (restriction) {
    return fail(
      "FORBIDDEN",
      restriction.type === "BAN"
        ? "You are banned from this community."
        : "You are muted in this community and cannot comment."
    );
  }

  let parentAuthorId: string | null = null;
  if (parentCommentId) {
    const parent = await prisma.comment.findUnique({
      where: { id: parentCommentId, postId },
      select: { userId: true },
    });
    if (!parent) return fail("NOT_FOUND", "Parent comment not found.");
    parentAuthorId = parent.userId;
  }

  // No replies between users where either blocked the other (#89): not on
  // their posts, and not to their comments.
  for (const authorId of new Set([post.userId, parentAuthorId])) {
    if (authorId && (await isBlockedBetween(userId, authorId))) {
      return fail("FORBIDDEN", "You can't reply here.");
    }
  }

  // Reply → notify the parent's author; top-level → the post's author. Never yourself.
  const recipient = parentCommentId ? parentAuthorId : post.userId;
  const notifyUserId = recipient !== userId ? recipient : null;

  return guard("createComment", "Something went wrong.", async () => {
    // Interactive transaction so the self-vote can reference the new comment.
    // Self-vote does NOT count toward comment karma (AC #58).
    const comment = await prisma.$transaction(async (tx) => {
      const created = await tx.comment.create({
        data: {
          postId,
          userId,
          body: validated.data.body,
          parentCommentId: parentCommentId ?? null,
          upvotes: 1, // author self-vote
        },
        select: { id: true },
      });

      await tx.commentVote.create({ data: { userId, commentId: created.id, voteValue: 1 } });

      if (notifyUserId) {
        await tx.notification.create({
          data: {
            userId: notifyUserId,
            actorId: userId,
            type: NotificationType.REPLY,
            postId,
            commentId: created.id,
          },
        });
      }
      return created;
    });

    return ok("Comment posted.", {
      commentId: comment.id,
      postId,
      postTitle: post.title,
      communityName: post.community.name,
    });
  });
}

/** Loads a live comment the user wrote. */
async function findOwnComment(userId: string, commentId: string, verb: "edit" | "delete") {
  const comment = await prisma.comment.findUnique({
    where: { id: commentId, isDeleted: false },
    select: { userId: true, body: true, ...locationSelect },
  });
  if (!comment) return fail("NOT_FOUND", "Comment not found.");
  if (comment.userId !== userId) return fail("FORBIDDEN", `You cannot ${verb} this comment.`);
  return comment;
}

export async function editComment(
  userId: string,
  commentId: string,
  body: unknown
): Promise<ServiceResult<CommentLocation>> {
  const validated = CommentBodySchema.safeParse({ body });
  if (!validated.success) return invalid(validated.error, "Invalid comment.");

  const comment = await findOwnComment(userId, commentId, "edit");
  if ("ok" in comment) return comment;

  return guard("editComment", "Something went wrong.", async () => {
    await prisma.$transaction([
      prisma.commentEditHistory.create({ data: { commentId, previousBody: comment.body } }),
      prisma.comment.update({ where: { id: commentId }, data: { body: validated.data.body } }),
    ]);
    return ok("Comment updated.", toLocation(comment));
  });
}

export async function deleteComment(
  userId: string,
  commentId: string
): Promise<ServiceResult<CommentLocation>> {
  const comment = await findOwnComment(userId, commentId, "delete");
  if ("ok" in comment) return comment;

  return guard("deleteComment", "Something went wrong.", async () => {
    const hidden = await prisma.$transaction(async (tx) => {
      await tx.comment.update({ where: { id: commentId }, data: { isDeleted: true } });
      return restrictMedia(tx, { commentId }, "ADMINS");
    });
    requestMediaRelocation(hidden);
    return ok("Comment deleted.", toLocation(comment));
  });
}

/** Up/down vote; voting the same way again removes the vote. */
export async function voteComment(
  userId: string,
  commentId: string,
  value: VoteValue
): Promise<ServiceResult<CommentLocation>> {
  const comment = await prisma.comment.findUnique({
    where: { id: commentId, isDeleted: false },
    select: { userId: true, ...locationSelect },
  });
  if (!comment) return fail("NOT_FOUND", "Comment not found.");

  const key = { userId_commentId: { userId, commentId } };
  const existing = await prisma.commentVote.findUnique({ where: key, select: { voteValue: true } });
  const change = voteChange(existing?.voteValue, value);

  return guard("voteComment", "Something went wrong.", async () => {
    const ops: Prisma.PrismaPromise<unknown>[] = [
      change.kind === "create"
        ? prisma.commentVote.create({ data: { userId, commentId, voteValue: value } })
        : change.kind === "update"
          ? prisma.commentVote.update({ where: key, data: { voteValue: value } })
          : prisma.commentVote.delete({ where: key }),
      prisma.comment.update({
        where: { id: commentId },
        data: { upvotes: bump(change.up), downvotes: bump(change.down) },
      }),
    ];
    // Self-votes never affect karma (AC #58).
    if (comment.userId !== userId) {
      ops.push(
        prisma.user.update({
          where: { id: comment.userId },
          data: { commentKarma: { increment: change.karma } },
        })
      );
    }
    await prisma.$transaction(ops);

    return ok("Vote recorded.", toLocation(comment));
  });
}

/** Saves the comment, or unsaves it if already saved. */
export async function toggleSaveComment(
  userId: string,
  commentId: string
): Promise<ServiceResult<{ saved: boolean }>> {
  const comment = await prisma.comment.findUnique({
    where: { id: commentId, isDeleted: false },
    select: { id: true },
  });
  if (!comment) return fail("NOT_FOUND", "Comment not found.");

  const key = { userId_commentId: { userId, commentId } };
  const existing = await prisma.savedComment.findUnique({ where: key });

  return guard<{ saved: boolean }>("toggleSaveComment", "Something went wrong.", async () => {
    if (existing) {
      await prisma.savedComment.delete({ where: key });
      return ok("Comment unsaved.", { saved: false });
    }
    await prisma.savedComment.create({ data: { userId, commentId } });
    return ok("Comment saved.", { saved: true });
  });
}

export async function reportComment(
  userId: string,
  commentId: string,
  reason: string
): Promise<ServiceResult> {
  const comment = await prisma.comment.findUnique({
    where: { id: commentId, isDeleted: false },
    select: { userId: true, post: { select: { communityId: true } } },
  });
  if (!comment) return fail("NOT_FOUND", "Comment not found.");

  return guard("reportComment", "Something went wrong.", async () => {
    await prisma.report.create({
      data: {
        reporterId: userId,
        communityId: comment.post.communityId,
        commentId,
        reportedUserId: comment.userId,
        customReason: reason.trim().slice(0, COMMENT_LIMITS.reportReasonMax) || null,
      },
    });
    return ok("Report submitted. Thank you.");
  });
}
