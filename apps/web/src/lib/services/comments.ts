import { prisma } from "@/lib/prisma";
import { NotificationType, type Prisma } from "@/generated/prisma/client";
import { CommentBodySchema } from "@aresocial/shared/validations/post";
import { displayName } from "@/lib/format";
import { NO_USER, visiblePostWhere } from "@/lib/queries/post-card";
import type { CommentData } from "@/lib/comments";
import { isBlockedBetween, noBlockWith } from "@/lib/services/blocks";
import { activeRestrictionWhere } from "@/lib/services/restrictions";
import { closedFail, isClosed } from "@/lib/services/community-access";
import { bump, setVoteChange, voteChange, type VoteValue } from "@/lib/services/votes";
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

const commentSelect = (viewer: string) =>
  ({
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
    user: { select: { id: true, username: true, name: true, postKarma: true, commentKarma: true } },
    votes: { where: { userId: viewer }, select: { voteValue: true } },
    saves: { where: { userId: viewer }, select: { savedAt: true } },
  }) satisfies Prisma.CommentSelect;

type CommentRow = Prisma.CommentGetPayload<{ select: ReturnType<typeof commentSelect> }>;

/** Who the viewer blocked, and who blocked the viewer. */
async function blocksOf(viewerId: string | null) {
  const rows = viewerId
    ? await prisma.userBlock.findMany({
        where: { OR: [{ blockerId: viewerId }, { blockedId: viewerId }] },
        select: { blockerId: true, blockedId: true },
      })
    : [];
  return {
    blocked: new Set(rows.filter((b) => b.blockerId === viewerId).map((b) => b.blockedId)),
    blockedBy: new Set(rows.filter((b) => b.blockedId === viewerId).map((b) => b.blockerId)),
  };
}

/**
 * One comment as the viewer may see it. Blocked by the viewer: hidden, but
 * they may reveal it. Blocked the viewer: unavailable (#89). Deleted or
 * removed: no text, author or votes (#178), so the page's data can't tell
 * who wrote it. Both are sent without text, author or votes.
 */
function toCommentData(c: CommentRow, blocks: Awaited<ReturnType<typeof blocksOf>>): CommentData {
  const base = {
    id: c.id,
    isPinned: c.isPinned,
    isDeleted: c.isDeleted,
    removedByMod: c.removedByMod,
    createdAt: c.createdAt.toISOString(),
    parentCommentId: c.parentCommentId,
  };
  const unavailable = blocks.blockedBy.has(c.userId);
  if (unavailable || c.isDeleted) {
    return {
      ...base,
      body: null,
      upvotes: 0,
      downvotes: 0,
      authorId: "",
      authorHandle: unavailable ? "unavailable" : "deleted",
      authorUsername: null,
      authorKarma: 0,
      myVote: null,
      isSaved: false,
      isHidden: false,
      isUnavailable: unavailable,
    };
  }
  return {
    ...base,
    body: c.body,
    upvotes: c.upvotes,
    downvotes: c.downvotes,
    authorId: c.userId,
    authorHandle: displayName(c.user, "deleted"),
    authorUsername: c.user.username,
    authorKarma: c.user.postKarma + c.user.commentKarma,
    myVote: (c.votes[0]?.voteValue ?? null) as 1 | -1 | null,
    isSaved: c.saves.length > 0,
    isHidden: blocks.blocked.has(c.userId),
    isUnavailable: false,
  };
}

/**
 * Every comment on a post, flat and oldest first, with the viewer's vote,
 * save and block state. Build the reply tree with `buildCommentTree`.
 */
export async function getPostComments(postId: string, viewerId: string | null): Promise<CommentData[]> {
  const [rows, blocks] = await Promise.all([
    prisma.comment.findMany({ where: { postId }, select: commentSelect(viewerId ?? NO_USER), orderBy: { createdAt: "asc" } }),
    blocksOf(viewerId),
  ]);
  return rows.map((c) => toCommentData(c, blocks));
}

/** One comment as `getPostComments` shapes it; `null` if it doesn't exist. */
export async function getComment(commentId: string, viewerId: string | null): Promise<CommentData | null> {
  const [row, blocks] = await Promise.all([
    prisma.comment.findUnique({ where: { id: commentId }, select: commentSelect(viewerId ?? NO_USER) }),
    blocksOf(viewerId),
  ]);
  return row ? toCommentData(row, blocks) : null;
}

/**
 * A live comment the user may act on (vote, save): not deleted, on a post
 * they can see, and no block either way with its author or the post's.
 */
function findReachableComment(userId: string, commentId: string) {
  return prisma.comment.findFirst({
    where: {
      id: commentId,
      isDeleted: false,
      user: noBlockWith(userId),
      post: { ...visiblePostWhere, user: noBlockWith(userId) },
    },
    select: { userId: true, ...locationSelect, post: { select: { title: true, community: { select: { name: true, status: true } } } } },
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
    select: { title: true, userId: true, community: { select: { id: true, name: true, status: true } } },
  });
  if (!post) return fail("NOT_FOUND", "Post not found.");
  if (isClosed(post.community.status)) return closedFail();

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
    select: {
      userId: true,
      body: true,
      ...locationSelect,
      post: { select: { title: true, community: { select: { name: true, status: true } } } },
    },
  });
  if (!comment) return fail("NOT_FOUND", "Comment not found.");
  if (comment.userId !== userId) return fail("FORBIDDEN", `You cannot ${verb} this comment.`);
  // Deleting your own comment still works in a closed community (#196); editing doesn't.
  if (verb === "edit" && isClosed(comment.post.community.status)) return closedFail();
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
  const comment = await findReachableComment(userId, commentId);
  if (!comment) return fail("NOT_FOUND", "Comment not found.");
  if (isClosed(comment.post.community.status)) return closedFail();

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
  const comment = await findReachableComment(userId, commentId);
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

// ─── API (#178): set, never toggle ───────────────────────────────────────────

/**
 * Sets the user's vote on a comment: 1, -1 or 0 for none. Same rules as
 * `voteComment`, but idempotent; one user's votes on one comment run one at
 * a time, so a double-sent request can't count twice.
 */
export async function setCommentVote(
  userId: string,
  commentId: string,
  value: VoteValue | 0
): Promise<ServiceResult<{ upvotes: number; downvotes: number; myVote: VoteValue | null }>> {
  const comment = await findReachableComment(userId, commentId);
  if (!comment) return fail("NOT_FOUND", "Comment not found.");
  if (isClosed(comment.post.community.status)) return closedFail();

  return guard("setCommentVote", "Something went wrong.", () =>
    prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`comment-vote:${userId}:${commentId}`}))`;
      const key = { userId_commentId: { userId, commentId } };
      const existing = await tx.commentVote.findUnique({ where: key, select: { voteValue: true } });
      const change = setVoteChange(existing?.voteValue, value);

      if (change) {
        if (change.kind === "create") await tx.commentVote.create({ data: { userId, commentId, voteValue: value } });
        else if (change.kind === "update") await tx.commentVote.update({ where: key, data: { voteValue: value } });
        else await tx.commentVote.delete({ where: key });
        // Self-votes never affect karma (AC #58).
        if (comment.userId !== userId) {
          await tx.user.update({ where: { id: comment.userId }, data: { commentKarma: { increment: change.karma } } });
        }
      }
      const counts = await tx.comment.update({
        where: { id: commentId },
        data: change ? { upvotes: bump(change.up), downvotes: bump(change.down) } : {},
        select: { upvotes: true, downvotes: true },
      });
      return ok("Vote recorded.", { ...counts, myVote: value === 0 ? null : value });
    })
  );
}

/** Saves or unsaves a comment; sending the same value twice changes nothing. */
export async function setCommentSaved(
  userId: string,
  commentId: string,
  saved: boolean
): Promise<ServiceResult<{ saved: boolean }>> {
  const comment = await findReachableComment(userId, commentId);
  if (!comment) return fail("NOT_FOUND", "Comment not found.");

  return guard("setCommentSaved", "Something went wrong.", async () => {
    if (saved) await prisma.savedComment.createMany({ data: [{ userId, commentId }], skipDuplicates: true });
    else await prisma.savedComment.deleteMany({ where: { userId, commentId } });
    return ok(saved ? "Comment saved." : "Comment unsaved.", { saved });
  });
}
