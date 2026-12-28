import { originRow, recordOrigin } from "@/lib/services/content-origin";
import { prisma } from "@/lib/prisma";
import { signalUnread } from "@/lib/realtime/bus";
import { NotificationType, Prisma } from "@/generated/prisma/client";
import { CommentBodySchema } from "@aresocial/shared/validations/post";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { tidyDoc } from "@aresocial/shared/rich-text/tidy";
import { displayName } from "@/lib/format";
import { NO_USER, visibleCommentWhere, visiblePostWhere } from "@/lib/queries/post-card";
import { DELETED_AUTHOR, authorState, authorStateSelect } from "@/lib/queries/account-visibility";
import { staffBadgeOf, staffBadgeSelect } from "@/lib/queries/badges";
import {
  COMMENT_PAGE_SIZE,
  MAX_LINKED_PARENTS,
  REPLY_PAGE_SIZE,
  type CommentData,
  type CommentReplies,
  type CommentSort,
  type CommentsPage,
  type CommentThread,
} from "@/lib/comments";
import { decodeCursor, encodeCursor, type DecodedCursor } from "@/lib/pagination";
import { isBlockedBetween, noBlockWith } from "@/lib/services/blocks";
import { banProblem, closedFail, isClosed, writeProblem } from "@/lib/services/community-access";
import { bump, setVoteChange, type VoteValue } from "@/lib/services/votes";
import { createOnce, keyInUse, removedSince, sameJson } from "@/lib/services/client-key";
import { fail, guard, invalid, ok, type ServiceResult } from "@/lib/services/result";
import { ClientKeySchema, type DraftChanged } from "@aresocial/shared/client-key";
import { postAccess } from "@/lib/services/posts";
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
    content: true,
    isPinned: true,
    isDeleted: true,
    removedByMod: true,
    upvotes: true,
    downvotes: true,
    createdAt: true,
    parentCommentId: true,
    userId: true,
    user: {
      select: { id: true, username: true, name: true, image: true, postKarma: true, commentKarma: true, ...authorStateSelect, ...staffBadgeSelect },
    },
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
function toCommentData(c: CommentRow, blocks: Awaited<ReturnType<typeof blocksOf>>, replyCount: number): CommentData {
  const base = {
    id: c.id,
    replyCount,
    isPinned: c.isPinned,
    isDeleted: c.isDeleted,
    removedByMod: c.removedByMod,
    createdAt: c.createdAt.toISOString(),
    parentCommentId: c.parentCommentId,
  };
  const unavailable = blocks.blockedBy.has(c.userId);
  // An account waiting for deletion (#144): removed comments show like
  // deleted ones; kept ones lose their author's name, link and karma.
  const author = authorState(c.user);
  if (unavailable || c.isDeleted || author === "removed") {
    return {
      ...base,
      isDeleted: true,
      body: null,
      content: null,
      upvotes: 0,
      downvotes: 0,
      authorId: "",
      authorHandle: unavailable ? "unavailable" : "deleted",
      authorUsername: null,
      authorImage: null,
      authorKarma: 0,
      myVote: null,
      isSaved: false,
      isHidden: false,
      isUnavailable: unavailable,
    };
  }
  const hidden = author === "hidden";
  return {
    ...base,
    body: c.body,
    // Stored ones may hold blank space from before #443; apps already installed don't remove it.
    content: c.content ? tidyDoc(c.content as RichTextDoc) : null,
    upvotes: c.upvotes,
    downvotes: c.downvotes,
    authorId: hidden ? "" : c.userId,
    authorHandle: hidden ? DELETED_AUTHOR : displayName(c.user, "deleted"),
    authorUsername: hidden ? null : c.user.username,
    authorImage: hidden ? null : c.user.image,
    authorKarma: hidden ? 0 : c.user.postKarma + c.user.commentKarma,
    authorBadge: hidden ? null : staffBadgeOf(c.user),
    myVote: (c.votes[0]?.voteValue ?? null) as 1 | -1 | null,
    isSaved: c.saves.length > 0,
    isHidden: blocks.blocked.has(c.userId),
    isUnavailable: false,
  };
}

// Comment pages (#205). A page holds top-level comments in the viewer's sort,
// plus the first REPLY_PREVIEW replies of each, and of each of those, down
// PREVIEW_DEPTH levels and PREVIEW_BUDGET comments at most. Every comment
// says how many direct replies it has, so the clients can offer the rest.

/** Replies loaded under each comment of a page. */
const REPLY_PREVIEW = 5;
/** Reply levels loaded below a page's comments. */
const PREVIEW_DEPTH = 4;
/** Replies loaded with one page, at most. */
const PREVIEW_BUDGET = 300;

/** What a page of top-level comments is ordered by, as SQL. */
const SCORE = Prisma.sql`CASE WHEN "isDeleted" THEN 0 ELSE upvotes - downvotes END`;

/**
 * One page of top-level comments, as ids, in `sort` order: best (score,
 * then oldest), new or old. Ties break on id, so the cursor is exact.
 * Pinned comments come first, on the first page only.
 */
async function topLevelIds(postId: string, sort: CommentSort, after: DecodedCursor<"date" | "score-date"> | null) {
  const where = Prisma.sql`"postId" = ${postId}::uuid AND "parentCommentId" IS NULL AND NOT "isPinned"`;
  type Row = { id: string; score: number; createdAt: Date };
  const take = COMMENT_PAGE_SIZE + 1;
  const from = after?.value;
  const { score, at } = from && !(from instanceof Date) ? from : { score: 0, at: from };
  const createdAt = at?.toISOString();
  let rows: Row[];
  if (sort === "best") {
    const keyset = after
      ? Prisma.sql`AND (${SCORE} < ${score}::int OR (${SCORE} = ${score}::int AND ("createdAt", id) > (${createdAt}::timestamp, ${after.id}::uuid)))`
      : Prisma.empty;
    rows = await prisma.$queryRaw<Row[]>`
      SELECT id, ${SCORE} AS score, "createdAt" FROM "Comment" WHERE ${where} ${keyset}
      ORDER BY score DESC, "createdAt", id LIMIT ${take}`;
  } else if (sort === "new") {
    const keyset = after ? Prisma.sql`AND ("createdAt", id) < (${createdAt}::timestamp, ${after.id}::uuid)` : Prisma.empty;
    rows = await prisma.$queryRaw<Row[]>`
      SELECT id, 0 AS score, "createdAt" FROM "Comment" WHERE ${where} ${keyset}
      ORDER BY "createdAt" DESC, id DESC LIMIT ${take}`;
  } else {
    const keyset = after ? Prisma.sql`AND ("createdAt", id) > (${createdAt}::timestamp, ${after.id}::uuid)` : Prisma.empty;
    rows = await prisma.$queryRaw<Row[]>`
      SELECT id, 0 AS score, "createdAt" FROM "Comment" WHERE ${where} ${keyset}
      ORDER BY "createdAt", id LIMIT ${take}`;
  }
  const page = rows.slice(0, COMMENT_PAGE_SIZE);
  const last = rows.length > COMMENT_PAGE_SIZE ? page.at(-1) : undefined;
  const value = last && (sort === "best" ? `${last.score}|${last.createdAt.toISOString()}` : last.createdAt.toISOString());
  return { ids: page.map((r) => r.id), last: last && value !== undefined ? { value, id: last.id } : null };
}

/** Up to `perParent` replies of each comment, oldest first, `limit` in all (the first replies of each come first). */
async function firstReplyIds(parentIds: string[], perParent: number, limit: number): Promise<string[]> {
  if (!parentIds.length || limit <= 0) return [];
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id FROM (
      SELECT id, row_number() OVER (PARTITION BY "parentCommentId" ORDER BY "createdAt", id) AS n
      FROM "Comment" WHERE "parentCommentId" = ANY(${parentIds}::uuid[])
    ) r WHERE n <= ${perParent} ORDER BY n LIMIT ${limit}`;
  return rows.map((r) => r.id);
}

/** `ids` with their first replies, as `CommentData` with reply counts, in `ids` order then replies. */
async function loadThreads(ids: string[], viewerId: string | null): Promise<CommentData[]> {
  const all = [...ids];
  const seen = new Set(ids);
  let level = ids;
  for (let depth = 0; depth < PREVIEW_DEPTH && level.length; depth++) {
    const replies = await firstReplyIds(level, REPLY_PREVIEW, PREVIEW_BUDGET - (all.length - ids.length));
    // `ids` can answer each other (a linked comment's parents, #419).
    level = replies.filter((id) => !seen.has(id));
    for (const id of level) seen.add(id);
    all.push(...level);
  }
  if (!all.length) return [];
  const [rows, counts, blocks] = await Promise.all([
    prisma.comment.findMany({ where: { id: { in: all } }, select: commentSelect(viewerId ?? NO_USER) }),
    prisma.comment.groupBy({ by: ["parentCommentId"], where: { parentCommentId: { in: all } }, _count: { _all: true } }),
    blocksOf(viewerId),
  ]);
  const replyCount = new Map(counts.map((c) => [c.parentCommentId, c._count._all]));
  const byId = new Map(rows.map((c) => [c.id, c]));
  return all.flatMap((id) => {
    const row = byId.get(id);
    return row ? [toCommentData(row, blocks, replyCount.get(id) ?? 0)] : [];
  });
}

/**
 * One page of a post's comments (#205): COMMENT_PAGE_SIZE top-level comments
 * in `sort` order, with the first replies of each thread, flat. Build the
 * tree with `buildCommentTree`. The caller checks the viewer may see the post.
 */
export async function getPostComments(
  postId: string,
  viewerId: string | null,
  { sort = "best", cursor }: { sort?: CommentSort; cursor?: string | null } = {}
): Promise<ServiceResult<CommentsPage>> {
  const after = decodeCursor(cursor, `comments:${postId}:${sort}`, sort === "best" ? "score-date" : "date");
  if (after === "invalid") return fail("INVALID", "That page link is not valid.");
  const [page, pinned] = await Promise.all([
    topLevelIds(postId, sort, after),
    after
      ? []
      : prisma.comment.findMany({
          where: { postId, parentCommentId: null, isPinned: true },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          take: COMMENT_PAGE_SIZE,
          select: { id: true },
        }),
  ]);
  const items = await loadThreads([...pinned.map((p) => p.id), ...page.ids], viewerId);
  const nextCursor = page.last ? encodeCursor({ scope: `comments:${postId}:${sort}`, ...page.last }) : null;
  return ok("", { items, nextCursor });
}

const COMMENT_NOT_FOUND = "This comment doesn't exist or was removed.";

/** The post a comment is on, if the viewer may see that post. */
async function readablePostOf(commentId: string, viewerId: string | null): Promise<ServiceResult<{ postId: string }>> {
  const comment = await prisma.comment.findUnique({ where: { id: commentId }, select: { postId: true } });
  if (!comment) return fail("NOT_FOUND", COMMENT_NOT_FOUND);
  const access = await postAccess(comment.postId, viewerId);
  if (access === "blocked") return fail("FORBIDDEN", "You blocked the author of this post. Unblock them to see it.");
  if (access === "missing") return fail("NOT_FOUND", COMMENT_NOT_FOUND);
  return ok("", comment);
}

/**
 * The conversation around a linked comment (#419): the comments it answers
 * (the nearest MAX_LINKED_PARENTS), the comment itself, and the first replies
 * of each. Same visibility as the comment's post; deleted, removed and
 * blocked comments come without text, as on a comment page.
 */
export async function getCommentThread(commentId: string, viewerId: string | null): Promise<ServiceResult<CommentThread>> {
  const post = await readablePostOf(commentId, viewerId);
  if (!post.ok) return post;
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    WITH RECURSIVE up AS (
      SELECT id, "parentCommentId", 0 AS above FROM "Comment" WHERE id = ${commentId}::uuid
      UNION ALL
      SELECT c.id, c."parentCommentId", up.above + 1 FROM "Comment" c
      JOIN up ON c.id = up."parentCommentId" WHERE up.above < ${MAX_LINKED_PARENTS}
    )
    SELECT id FROM up ORDER BY above DESC`;
  const path = rows.map((r) => r.id);
  return ok("", { postId: post.data.postId, path, items: await loadThreads(path, viewerId) });
}

/**
 * More replies to a comment (#205): REPLY_PAGE_SIZE of them, oldest first,
 * after the reply `afterId` (or from the first), with their first replies.
 * Same visibility as the comment's post.
 */
export async function getCommentReplies(
  parentId: string,
  viewerId: string | null,
  afterId?: string
): Promise<ServiceResult<CommentReplies>> {
  const post = await readablePostOf(parentId, viewerId);
  if (!post.ok) return post;
  const after = afterId
    ? await prisma.comment.findFirst({ where: { id: afterId, parentCommentId: parentId }, select: { id: true, createdAt: true } })
    : null;
  if (afterId && !after) return fail("INVALID", "That page link is not valid.");
  const replies = await prisma.comment.findMany({
    where: {
      parentCommentId: parentId,
      ...(after && {
        OR: [{ createdAt: { gt: after.createdAt } }, { createdAt: after.createdAt, id: { gt: after.id } }],
      }),
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: REPLY_PAGE_SIZE,
    select: { id: true },
  });
  return ok("", { items: await loadThreads(replies.map((r) => r.id), viewerId) });
}

/** One comment as a comment page shapes it; `null` if it doesn't exist. */
export async function getComment(commentId: string, viewerId: string | null): Promise<CommentData | null> {
  const [row, blocks, replyCount] = await Promise.all([
    prisma.comment.findUnique({ where: { id: commentId }, select: commentSelect(viewerId ?? NO_USER) }),
    blocksOf(viewerId),
    prisma.comment.count({ where: { parentCommentId: commentId } }),
  ]);
  return row ? toCommentData(row, blocks, replyCount) : null;
}

/**
 * A live comment the user may act on (vote, save): not deleted, on a post
 * they can see, and no block either way with its author or the post's.
 */
function findReachableComment(userId: string, commentId: string) {
  return prisma.comment.findFirst({
    where: {
      id: commentId,
      ...visibleCommentWhere,
      user: noBlockWith(userId),
      post: { ...visiblePostWhere, user: noBlockWith(userId) },
    },
    select: { userId: true, ...locationSelect, post: { select: { title: true, communityId: true, community: { select: { name: true, status: true } } } } },
  });
}

// ─── Writes ───────────────────────────────────────────────────────────────────

/** A comment's text (#156): the editor's document, or Markdown from older clients. */
export type CommentText = { content?: unknown; body?: unknown };

type NewComment = ReturnType<typeof CommentBodySchema.parse> & { postId: string; parentCommentId?: string; clientKey?: string };
type CreatedComment = CommentLocation & { commentId: string } & DraftChanged;

/** `clientKey`: one per draft, so sending it again is safe (#369). */
export async function createComment(
  userId: string,
  input: CommentText & { postId: string; parentCommentId?: string; clientKey?: unknown }
): Promise<ServiceResult<CreatedComment>> {
  const { postId, parentCommentId } = input;
  const validated = CommentBodySchema.safeParse({ content: input.content, body: input.body });
  if (!validated.success) return invalid(validated.error, "Invalid comment.");
  const key = ClientKeySchema.safeParse(input.clientKey);
  if (!key.success) return invalid(key.error, "Invalid comment.");
  const comment = { ...validated.data, postId, parentCommentId, clientKey: key.data };
  return createOnce(
    comment.clientKey,
    (clientKey) => findSavedComment(userId, clientKey, comment),
    () => saveComment(userId, comment)
  );
}

/** The comment an earlier try with this key saved (#369), and whether the draft changed since. */
async function findSavedComment(userId: string, clientKey: string, draft: NewComment): Promise<ServiceResult<CreatedComment> | null> {
  const saved = await prisma.comment.findUnique({
    where: { userId_clientKey: { userId, clientKey } },
    select: { id: true, body: true, content: true, parentCommentId: true, ...locationSelect },
  });
  if (!saved) return null;
  if (saved.postId !== draft.postId || saved.parentCommentId !== (draft.parentCommentId ?? null)) return keyInUse();
  const visible = await prisma.comment.count({ where: { id: saved.id, ...visibleCommentWhere, post: visiblePostWhere } });
  if (!visible) return removedSince("comment");
  const same = saved.body === draft.body && sameJson(saved.content, draft.content);
  return ok("Comment posted.", { commentId: saved.id, ...toLocation(saved), ...(same ? {} : { draftChanged: true as const }) });
}

async function saveComment(userId: string, draft: NewComment): Promise<ServiceResult<CreatedComment>> {
  const { postId, parentCommentId } = draft;

  const post = await prisma.post.findUnique({
    where: { id: postId, ...visiblePostWhere },
    select: { title: true, userId: true, community: { select: { id: true, name: true } } },
  });
  if (!post) return fail("NOT_FOUND", "Post not found.");

  const denied = await writeProblem(userId, post.community.id);
  if (denied) return denied;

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
          body: draft.body,
          previewText: draft.previewText,
          content: draft.content as Prisma.InputJsonValue,
          parentCommentId: parentCommentId ?? null,
          clientKey: draft.clientKey,
          upvotes: 1, // author self-vote
        },
        select: { id: true },
      });

      await tx.commentVote.create({ data: { userId, commentId: created.id, voteValue: 1 } });
      await recordOrigin(tx, "COMMENT_CREATE", created.id, userId);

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
    if (notifyUserId) await signalUnread([notifyUserId]);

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
      content: true,
      ...locationSelect,
      post: { select: { title: true, community: { select: { id: true, name: true } } } },
    },
  });
  if (!comment) return fail("NOT_FOUND", "Comment not found.");
  if (comment.userId !== userId) return fail("FORBIDDEN", `You cannot ${verb} this comment.`);
  // Deleting your own comment still works in a closed community (#196) or while banned or muted (#400); editing doesn't.
  const denied = verb === "edit" ? await writeProblem(userId, comment.post.community.id) : null;
  return denied ?? comment;
}

export async function editComment(
  userId: string,
  commentId: string,
  text: CommentText
): Promise<ServiceResult<CommentLocation>> {
  const validated = CommentBodySchema.safeParse({ content: text.content, body: text.body });
  if (!validated.success) return invalid(validated.error, "Invalid comment.");

  const comment = await findOwnComment(userId, commentId, "edit");
  if ("ok" in comment) return comment;

  return guard("editComment", "Something went wrong.", async () => {
    await prisma.$transaction([
      prisma.commentEditHistory.create({
        data: { commentId, previousBody: comment.body, previousContent: (comment.content as Prisma.InputJsonValue | null) ?? Prisma.DbNull },
      }),
      prisma.comment.update({
        where: { id: commentId },
        data: {
          body: validated.data.body,
          previewText: validated.data.previewText,
          content: validated.data.content as Prisma.InputJsonValue,
        },
      }),
      originRow("COMMENT_EDIT", commentId, userId),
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

// ─── API (#178): set, never toggle ───────────────────────────────────────────

/**
 * Sets the user's vote on a comment: 1, -1 or 0 for none. Idempotent; one
 * user's votes on one comment run one at a time, so a double-sent request
 * can't count twice.
 */
export async function setCommentVote(
  userId: string,
  commentId: string,
  value: VoteValue | 0
): Promise<ServiceResult<{ upvotes: number; downvotes: number; myVote: VoteValue | null }>> {
  const comment = await findReachableComment(userId, commentId);
  if (!comment) return fail("NOT_FOUND", "Comment not found.");
  if (isClosed(comment.post.community.status)) return closedFail();
  // A ban stops voting, but not taking a vote back (#401).
  const denied = value === 0 ? null : await banProblem(userId, comment.post.communityId);
  if (denied) return denied;

  return guard("setCommentVote", "Something went wrong.", () =>
    prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`comment-vote:${userId}:${commentId}`}))`;
      const key = { userId_commentId: { userId, commentId } };
      const existing = await tx.commentVote.findUnique({ where: key, select: { voteValue: true } });
      const change = setVoteChange(existing?.voteValue, value);

      if (change) {
        if (change.kind === "create") await tx.commentVote.create({ data: { userId, commentId, voteValue: value } });
        else if (change.kind === "update") await tx.commentVote.update({ where: key, data: { voteValue: value, votedAt: new Date() } });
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
