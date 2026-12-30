import type { CommentNode } from "@aresocial/shared/comments";
import { handleLabel } from "@aresocial/shared/format";

/** Reply levels that indent on a phone, like the web's MAX_INDENT.phone. */
export const MAX_INDENT = 2;

export type CommentRow = {
  node: CommentNode;
  /** Indent level, 0 to MAX_INDENT. */
  depth: number;
  /** The comments whose thread line runs beside this row, outermost first; tapping one collapses it. */
  lines: string[];
  /** Set where replies stop indenting: who this one answers. */
  replyingTo?: string;
  /** Can be collapsed: has replies and still indents them. */
  collapsible: boolean;
  /** A "Show N more replies" row for `node`'s replies not loaded yet (#205), not the comment itself. */
  more?: true;
};

/** List key of a row. */
export const rowKey = (row: CommentRow) => (row.more ? `more:${row.node.id}` : row.node.id);

/** Whether every field is the same, except those in `skip`. Looks at all fields, so one added later counts too. */
export const sameFields = <T extends object>(a: T, b: T, skip: (keyof T)[]) =>
  (Object.keys({ ...a, ...b }) as (keyof T)[]).every((key) => skip.includes(key) || Object.is(a[key], b[key]));

/** Whether two rows look the same (#492). The tree copies every comment, so the content is compared; a row doesn't draw `replies`. */
export const sameRow = (a: CommentRow, b: CommentRow) =>
  sameFields(a, b, ["node", "lines"]) &&
  a.lines.length === b.lines.length &&
  a.lines.every((id, i) => id === b.lines[i]) &&
  sameFields(a.node, b.node, ["replies"]);

/**
 * The reply tree as list rows, like the web's thread: replies indent up to
 * MAX_INDENT, then stay in their parent's column with "replying to". A
 * collapsed comment's replies are left out. Replies not loaded yet get a
 * "more" row after the loaded ones (#205).
 */
export function commentRows(roots: CommentNode[], collapsed: ReadonlySet<string>): CommentRow[] {
  const rows: CommentRow[] = [];
  const walk = (nodes: CommentNode[], depth: number, lines: string[], replyingTo?: string) => {
    for (const node of nodes) {
      const flatten = depth >= MAX_INDENT;
      const collapsible = (node.replies.length > 0 || node.moreReplies > 0) && !flatten;
      rows.push({ node, depth, lines, replyingTo, collapsible });
      if (collapsible && collapsed.has(node.id)) continue;
      const childDepth = flatten ? depth : depth + 1;
      const childLines = flatten ? lines : [...lines, node.id];
      if (node.replies.length) {
        walk(node.replies, childDepth, childLines, flatten ? handleLabel(node.authorHandle, node.authorUsername) : undefined);
      }
      if (node.moreReplies > 0) rows.push({ node, depth: childDepth, lines: childLines, collapsible: false, more: true });
    }
  };
  walk(roots, 0, []);
  return rows;
}
