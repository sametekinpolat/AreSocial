import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/format";
import type { Prisma } from "@/generated/prisma/client";
import { findPostCards, visibleCommentWhere, visiblePostWhere } from "@/lib/queries/post-card";
import { DELETED_AUTHOR, authorState, authorStateSelect } from "@/lib/queries/account-visibility";
import { noBlockWith } from "@/lib/services/blocks";
import { fail, guard, ok, type ServiceResult } from "@/lib/services/result";
import { decodeCursor, encodeCursor, type Cursor } from "@/lib/pagination";
import type { FeedPostData } from "@aresocial/shared/posts";
import type { Page, SavedCommentItem } from "@aresocial/shared/api";

/**
 * Saved posts and comments (#108). Saving never keeps content visible: the
 * lists apply the same rules as feeds, so removed or deleted items and
 * anything by someone blocked either way drop out (and come back if, say, a
 * block is lifted). Only the owner ever reads their lists.
 */

/** Items per batch of a Saved list. */
export const SAVED_PAGE_SIZE = 20;

/** A post the viewer may see, like the feeds. */
const visiblePostFor = (userId: string) =>
  ({ ...visiblePostWhere, user: noBlockWith(userId) }) satisfies Prisma.PostWhereInput;

/** A comment the viewer may see: not deleted or removed, on a post they may see. */
const visibleCommentFor = (userId: string) =>
  ({ ...visibleCommentWhere, user: noBlockWith(userId), post: visiblePostFor(userId) }) satisfies Prisma.CommentWhereInput;

// ─── Writes ───────────────────────────────────────────────────────────────────

/**
 * Saves or unsaves a post. Sets rather than toggles, so a retry is safe.
 * Posts the viewer can't see are NOT_FOUND.
 */
export async function setPostSaved(
  userId: string,
  postId: string,
  saved: boolean
): Promise<ServiceResult<{ saved: boolean }>> {
  const post = await prisma.post.findFirst({ where: { id: postId, ...visiblePostFor(userId) }, select: { id: true } });
  if (!post) return fail("NOT_FOUND", "Post not found.");

  return guard("setPostSaved", "Something went wrong.", async () => {
    if (saved) await prisma.savedPost.createMany({ data: [{ userId, postId }], skipDuplicates: true });
    else await prisma.savedPost.deleteMany({ where: { userId, postId } });
    return ok(saved ? "Post saved." : "Post unsaved.", { saved });
  });
}

// ─── Reads ────────────────────────────────────────────────────────────────────

const INVALID_CURSOR = "That page link is not valid. Reload the page and try again.";

/** Keyset filter for "saved before the cursor": newest first, the id breaks ties. */
function savedBefore(cursor: Cursor | null, idField: "postId" | "commentId") {
  if (!cursor) return {};
  const at = new Date(String(cursor.value));
  return { OR: [{ savedAt: { lt: at } }, { savedAt: at, [idField]: { lt: cursor.id } }] };
}

/** The decoded cursor, or `"invalid"` when it is malformed or has a bad date. */
function readCursor(raw: string | null | undefined, scope: string): Cursor | null | "invalid" {
  const cursor = decodeCursor(raw, scope);
  if (cursor === "invalid" || !cursor) return cursor;
  return typeof cursor.value === "string" && !Number.isNaN(new Date(cursor.value).getTime()) ? cursor : "invalid";
}

function nextCursorOf<T extends { savedAt: Date }>(rows: T[], scope: string, idOf: (row: T) => string): string | null {
  const last = rows.at(SAVED_PAGE_SIZE - 1);
  return rows.length > SAVED_PAGE_SIZE && last
    ? encodeCursor({ scope, value: last.savedAt.toISOString(), id: idOf(last) })
    : null;
}

/** Your saved posts, newest saved first, one batch at a time. */
export async function getSavedPostsPage(
  userId: string,
  rawCursor?: string | null
): Promise<ServiceResult<Page<FeedPostData>>> {
  const scope = `saved-posts:${userId}`;
  const cursor = readCursor(rawCursor, scope);
  if (cursor === "invalid") return fail("INVALID", INVALID_CURSOR);

  const rows = await prisma.savedPost.findMany({
    where: { AND: [{ userId, post: visiblePostFor(userId) }, savedBefore(cursor, "postId")] },
    orderBy: [{ savedAt: "desc" }, { postId: "desc" }],
    take: SAVED_PAGE_SIZE + 1,
    select: { postId: true, savedAt: true },
  });
  const page = rows.slice(0, SAVED_PAGE_SIZE);
  const cards = await findPostCards({ where: { id: { in: page.map((r) => r.postId) } } }, userId);
  const byId = new Map(cards.map((c) => [c.id, c]));
  const items = page.flatMap((r) => byId.get(r.postId) ?? []);
  return ok("Saved posts loaded.", { items, nextCursor: nextCursorOf(rows, scope, (r) => r.postId) });
}

/** Your saved comments, newest saved first, one batch at a time. */
export async function getSavedCommentsPage(
  userId: string,
  rawCursor?: string | null
): Promise<ServiceResult<Page<SavedCommentItem>>> {
  const scope = `saved-comments:${userId}`;
  const cursor = readCursor(rawCursor, scope);
  if (cursor === "invalid") return fail("INVALID", INVALID_CURSOR);

  const rows = await prisma.savedComment.findMany({
    where: { AND: [{ userId, comment: visibleCommentFor(userId) }, savedBefore(cursor, "commentId")] },
    orderBy: [{ savedAt: "desc" }, { commentId: "desc" }],
    take: SAVED_PAGE_SIZE + 1,
    select: {
      commentId: true,
      savedAt: true,
      comment: {
        select: {
          body: true,
          upvotes: true,
          downvotes: true,
          createdAt: true,
          user: { select: { username: true, name: true, image: true, ...authorStateSelect } },
          post: { select: { id: true, title: true, community: { select: { name: true } } } },
        },
      },
    },
  });
  const items = rows.slice(0, SAVED_PAGE_SIZE).map(({ commentId, comment: c }): SavedCommentItem => {
    const listed = authorState(c.user) === "listed";
    return {
      id: commentId,
      body: c.body,
      score: c.upvotes - c.downvotes,
      createdAt: c.createdAt.toISOString(),
      postId: c.post.id,
      postTitle: c.post.title,
      communityName: c.post.community.name,
      authorHandle: listed ? displayName(c.user, "anonymous") : DELETED_AUTHOR,
      authorUsername: listed ? c.user.username : null,
      authorImage: listed ? c.user.image : null,
    };
  });
  return ok("Saved comments loaded.", { items, nextCursor: nextCursorOf(rows, scope, (r) => r.commentId) });
}
