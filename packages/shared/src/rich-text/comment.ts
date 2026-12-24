import { markdownToDoc } from "./markdown";
import { toPlainText } from "./plain-text";
import { tidyDoc } from "./tidy";
import type { MarkType, RichTextBlock, RichTextDoc, RichTextInline, RichTextListItem } from "./schema";

/**
 * Comments use a compact subset of the post format (#156): inline
 * formatting, links, spoilers, lists, quotes and code blocks. No headings,
 * tables or superscript. Editors offer only these; the server enforces them
 * with `toCommentDoc`.
 */
export const COMMENT_MARK_TYPES = ["bold", "italic", "strike", "code", "link", "spoiler"] as const satisfies readonly MarkType[];
export const COMMENT_BLOCK_TYPES = ["paragraph", "codeBlock", "bulletList", "orderedList", "blockquote"] as const;

const MARKS = new Set<string>(COMMENT_MARK_TYPES);

function inline(nodes: RichTextInline[] | undefined): RichTextInline[] | undefined {
  if (!nodes) return undefined;
  return nodes.map((n) => {
    if (n.type !== "text" || !n.marks) return n;
    const marks = n.marks.filter((m) => MARKS.has(m.type));
    return marks.length ? { ...n, marks } : { type: "text", text: n.text };
  });
}

const paragraph = (content: RichTextInline[] | undefined): RichTextBlock => (content?.length ? { type: "paragraph", content } : { type: "paragraph" });

function blocks(list: RichTextBlock[]): RichTextBlock[] {
  return list.flatMap((b): RichTextBlock[] => {
    switch (b.type) {
      case "paragraph":
        return [paragraph(inline(b.content))];
      case "heading":
        // Kept as text, so nothing the author wrote disappears.
        return [paragraph(inline(b.content))];
      case "codeBlock":
        return [b];
      case "blockquote":
        return [{ type: "blockquote", content: blocks(b.content) }];
      case "bulletList":
        return [{ type: "bulletList", content: items(b.content) }];
      case "orderedList":
        return [{ ...b, content: items(b.content) }];
      case "table":
        // One line per row with text, cells separated by " · ".
        return b.content.flatMap((row) => {
          const text = row.content
            .map((cell) => toPlainText({ type: "doc", content: cell.content }).replace(/\s+/g, " "))
            .filter(Boolean)
            .join(" · ");
          return text ? [paragraph([{ type: "text", text }])] : [];
        });
    }
  });
}

function items(list: RichTextListItem[]): RichTextListItem[] {
  return list.map((item) => ({ type: "listItem", content: blocks(item.content) }));
}

/** Reduces an already sanitised document to the comment subset. */
export function toCommentDoc(doc: RichTextDoc): RichTextDoc {
  return { type: "doc", content: blocks(doc.content) };
}

/**
 * What a comment shows: its document, or for comments written before the
 * editor (#156), its Markdown `body` as a document. Without blank space
 * nobody needs, which older ones may still hold (#443).
 */
export function commentDoc(comment: { content?: RichTextDoc | null; body: string | null }): RichTextDoc {
  return tidyDoc(comment.content ?? markdownToDoc(comment.body ?? ""));
}
