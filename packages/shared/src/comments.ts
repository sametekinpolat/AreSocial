/**
 * Comments as the web's post page and the API (`GET /posts/{id}/comments`)
 * send them, and the reply tree both clients build from them (#178).
 *
 * Comments come a page at a time (#205): a page of top-level comments with
 * the first few replies of each thread, then "Show N more replies" loads the
 * rest of one comment's replies. Both clients keep what they loaded in a
 * `CommentList` and build the tree from its items.
 */

import type { BadgeDisplay } from "./badges";
import type { RichTextDoc } from "./rich-text/schema";

/** Comment as the post page receives it from the server. */
export type CommentData = {
  id: string;
  /** Plain text; Markdown for comments from before the editor (#156). Render `commentDoc` instead. */
  body: string | null;
  /** The comment's document (#156); `null` for older comments and for ones not shown. */
  content: RichTextDoc | null;
  isPinned: boolean;
  isDeleted: boolean;
  removedByMod: boolean;
  upvotes: number;
  downvotes: number;
  createdAt: string;
  parentCommentId: string | null;
  authorId: string;
  /** How to show the author: username, display name or generated nickname (#168). */
  authorHandle: string;
  /** For "u/" and the profile link; `null` without a username, or when no author is sent. */
  authorUsername: string | null;
  /** The author's profile photo (#265); `null` without one, or when the author is hidden. */
  authorImage: string | null;
  authorKarma: number;
  /** The author's university staff title (#138), the only badge shown next to a name. */
  authorBadge?: BadgeDisplay | null;
  myVote: 1 | -1 | null;
  isSaved: boolean;
  /** Written by someone the viewer blocked; the viewer may reveal it. */
  isHidden: boolean;
  /** Written by someone who blocked the viewer: no text or author is sent (#89). */
  isUnavailable: boolean;
  /** Direct replies on the server, loaded or not (#205). */
  replyCount: number;
};

export type CommentNode = CommentData & {
  replies: CommentNode[];
  /** Loaded replies, at every depth below this comment. */
  descendantCount: number;
  /** Direct replies not loaded yet: what "Show N more replies" loads. */
  moreReplies: number;
};

/** Top-level comments per page (#205). */
export const COMMENT_PAGE_SIZE = 50;
/** Direct replies per "Show more replies" (#205). */
export const REPLY_PAGE_SIZE = 20;

/** One page of a post's top-level comments, with the first replies of each thread (#205). */
export type CommentsPage = { items: CommentData[]; nextCursor: string | null };
/** More replies to one comment, with their first replies (#205). */
export type CommentReplies = { items: CommentData[] };

/** Comments shown above a linked one, at most (#419): a safety limit for extreme threads. */
export const MAX_LINKED_PARENTS = 100;

/**
 * The conversation around a linked comment (#419), added to the normal list
 * with `addThread`. `path` leads to the comment: the comments it answers,
 * outermost first, then the comment itself.
 */
export type CommentThread = { postId: string; path: string[]; items: CommentData[] };

export const COMMENT_SORTS = ["best", "new", "old"] as const;
export type CommentSort = (typeof COMMENT_SORTS)[number];

const time = (c: CommentData) => new Date(c.createdAt).getTime();

const COMPARE: Record<CommentSort, (a: CommentData, b: CommentData) => number> = {
  best: (a, b) => b.upvotes - b.downvotes - (a.upvotes - a.downvotes) || time(a) - time(b),
  new: (a, b) => time(b) - time(a),
  old: (a, b) => time(a) - time(b),
};

/**
 * Turns the flat list into a reply tree. Pinned comments stay on top of the
 * first level; every level is ordered by `sort`. Replies whose parent is
 * missing are promoted to the top level. The comments leading to a linked one
 * (`linked`, #419) come first on their level, above pinned ones.
 */
export function buildCommentTree(comments: CommentData[], sort: CommentSort, linked: string[] = []): CommentNode[] {
  const onPath = new Set(linked);
  const nodes = new Map<string, CommentNode>();
  for (const c of comments) nodes.set(c.id, { ...c, replies: [], descendantCount: 0, moreReplies: 0 });

  const roots: CommentNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentCommentId ? nodes.get(node.parentCommentId) : undefined;
    (parent ? parent.replies : roots).push(node);
  }

  const order = (list: CommentNode[], top: boolean) => {
    list.sort(
      (a, b) =>
        Number(onPath.has(b.id)) - Number(onPath.has(a.id)) ||
        (top ? Number(b.isPinned) - Number(a.isPinned) : 0) ||
        COMPARE[sort](a, b)
    );
    for (const n of list) {
      order(n.replies, false);
      n.descendantCount = n.replies.reduce((sum, r) => sum + 1 + r.descendantCount, 0);
      n.moreReplies = Math.max(0, n.replyCount - n.replies.length);
    }
  };
  order(roots, true);
  return roots;
}

// ─── What a client has loaded (#205) ─────────────────────────────────────────

/**
 * The comments a client has loaded for one post: the pages of top-level
 * comments, the replies it asked for, the comments the viewer wrote here
 * (`sent`) and those leading to a linked comment (`linked`, #419). The last
 * two arrive out of order. `sort` is the one its pages and `nextCursor` belong
 * to (#483): what is on screen and the next page always follow it.
 */
export type CommentList = { items: CommentData[]; nextCursor: string | null; sort: CommentSort; sent: string[]; linked?: string[] };

export const commentList = (page: CommentsPage, sort: CommentSort = "best"): CommentList => ({ ...page, sort, sent: [] });

/** `list` in another sort without asking the server (#483); `null` while there are more pages, which only the server can sort. */
export const sortLoaded = (list: CommentList, sort: CommentSort): CommentList | null => (list.nextCursor === null ? { ...list, sort } : null);

/**
 * `items` with `more` added; a comment in both takes `more`'s copy, which is
 * newer. Reply counts only grow on a client, so the larger one stays.
 */
export function mergeComments<T extends CommentData>(items: T[], more: T[]): T[] {
  const byId = new Map(items.map((c) => [c.id, c]));
  for (const c of more) {
    const old = byId.get(c.id);
    byId.set(c.id, old ? { ...c, replyCount: Math.max(c.replyCount, old.replyCount) } : c);
  }
  return [...byId.values()];
}

/** The conversation around a linked comment joins the list (#419). */
export const addThread = (list: CommentList, { items, path }: Pick<CommentThread, "items" | "path">): CommentList => ({
  ...list,
  items: mergeComments(list.items, items),
  linked: path,
});

/** The first page in another sort replaces the list; the linked conversation stays, with the replies loaded in it (#419). */
export function replacePage(list: CommentList, page: CommentsPage, sort: CommentSort): CommentList {
  const kept = new Set(list.linked?.slice(0, 1));
  // A Set also visits what is added while it is being read.
  for (const id of kept) for (const c of list.items) if (c.parentCommentId === id) kept.add(c.id);
  return { ...list, items: mergeComments(list.items.filter((c) => kept.has(c.id)), page.items), nextCursor: page.nextCursor, sort };
}

/**
 * The server sent the first page of Best again, after a change. A list in
 * another sort only takes newer copies of the comments it has (#483): the
 * others belong further down, after comments that aren't loaded yet.
 */
export function refreshComments(list: CommentList, best: CommentData[]): CommentList {
  if (list.sort === "best") return { ...list, items: mergeComments(list.items, best) };
  const known = new Set(list.items.map((c) => c.id));
  return { ...list, items: mergeComments(list.items, best.filter((c) => known.has(c.id))) };
}

/** The page of top-level comments after `cursor` joins the list, unless the list changed while it was loading (#483). */
export const addCommentsPage = (list: CommentList, page: CommentsPage, cursor: string): CommentList =>
  list.nextCursor === cursor ? { ...list, items: mergeComments(list.items, page.items), nextCursor: page.nextCursor } : list;

/**
 * Replies loaded with "Show more replies" join the list. Those whose parent
 * is no longer in it are left out: they would show as top-level comments (#483).
 */
export function addReplies(list: CommentList, replies: CommentData[]): CommentList {
  const known = new Set(list.items.map((c) => c.id));
  // A Set also visits what is added while it is being read.
  for (const id of known) for (const c of replies) if (c.parentCommentId === id) known.add(c.id);
  return { ...list, items: mergeComments(list.items, replies.filter((c) => known.has(c.id))) };
}

/**
 * A comment the viewer just wrote: it joins the list, and its parent counts
 * one more reply. A list without the parent stays as it is: the reply would
 * show as a top-level comment (#419).
 */
export function addSentComment(list: CommentList, comment: CommentData): CommentList {
  // Loaded meanwhile, when an earlier try had posted it and its answer got lost (#369).
  if (list.items.some((c) => c.id === comment.id)) return { ...list, items: mergeComments(list.items, [comment]) };
  if (comment.parentCommentId && !list.items.some((c) => c.id === comment.parentCommentId)) return list;
  const items = list.items.map((c) => (c.id === comment.parentCommentId ? { ...c, replyCount: c.replyCount + 1 } : c));
  return { ...list, items: mergeComments(items, [comment]), sent: [...list.sent, comment.id] };
}

/** One comment changed (vote, save, edit, delete). */
export const patchComment = (list: CommentList, id: string, patch: (c: CommentData) => CommentData): CommentList => ({
  ...list,
  items: list.items.map((c) => (c.id === id ? patch(c) : c)),
});

/**
 * Where "Show more replies" carries on for `parentId`: the newest reply
 * loaded from the server. Replies come oldest first, so those are the ones
 * after it; replies the viewer just wrote are skipped, as they are newer
 * than the ones still missing, and so is a linked one (#419).
 */
export function repliesAfter(list: CommentList, parentId: string): string | undefined {
  const outOfOrder = new Set([...list.sent, ...(list.linked ?? [])]);
  let last: CommentData | undefined;
  for (const c of list.items) {
    if (c.parentCommentId !== parentId || outOfOrder.has(c.id)) continue;
    if (!last || c.createdAt > last.createdAt || (c.createdAt === last.createdAt && c.id > last.id)) last = c;
  }
  return last?.id;
}
