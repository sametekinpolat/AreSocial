/**
 * Comments as the web's post page and the API (`GET /posts/{id}/comments`)
 * send them, and the reply tree both clients build from them (#178).
 */

/** Comment as the post page receives it from the server. */
export type CommentData = {
  id: string;
  body: string | null;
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
  authorKarma: number;
  myVote: 1 | -1 | null;
  isSaved: boolean;
  /** Written by someone the viewer blocked; the viewer may reveal it. */
  isHidden: boolean;
  /** Written by someone who blocked the viewer: no text or author is sent (#89). */
  isUnavailable: boolean;
};

export type CommentNode = CommentData & { replies: CommentNode[]; descendantCount: number };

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
 * missing are promoted to the top level.
 */
export function buildCommentTree(comments: CommentData[], sort: CommentSort): CommentNode[] {
  const nodes = new Map<string, CommentNode>();
  for (const c of comments) nodes.set(c.id, { ...c, replies: [], descendantCount: 0 });

  const roots: CommentNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentCommentId ? nodes.get(node.parentCommentId) : undefined;
    (parent ? parent.replies : roots).push(node);
  }

  const order = (list: CommentNode[], top: boolean) => {
    list.sort((a, b) => (top ? Number(b.isPinned) - Number(a.isPinned) : 0) || COMPARE[sort](a, b));
    for (const n of list) {
      order(n.replies, false);
      n.descendantCount = n.replies.reduce((sum, r) => sum + 1 + r.descendantCount, 0);
    }
  };
  order(roots, true);
  return roots;
}
