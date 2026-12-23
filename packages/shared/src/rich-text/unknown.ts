import { warnUnknown } from "../unknown";
import {
  MARK_TYPES,
  type RichTextBlock,
  type RichTextDoc,
  type RichTextInline,
  type RichTextListItem,
  type RichTextMark,
  type RichTextTableCell,
  type RichTextTableRow,
  type RichTextText,
} from "./schema";

/**
 * Documents with blocks or marks newer than this build (#444).
 *
 * `readableDoc` turns them into ones the renderers know: an unknown mark is
 * dropped and its text kept, an unknown block becomes the text inside it
 * (with its own marks, so a spoiler stays hidden), and one without any text
 * becomes `notice`. A document with nothing unknown comes back as it is.
 */

type Node = { type?: unknown; text?: unknown; marks?: RichTextMark[]; content?: unknown };

const MARKS = new Set<string>(MARK_TYPES);
const BLOCKS = new Set<unknown>([
  "paragraph",
  "heading",
  "codeBlock",
  "bulletList",
  "orderedList",
  "blockquote",
  "table",
] satisfies RichTextBlock["type"][]);

const childrenOf = (node: Node): Node[] => (Array.isArray(node.content) ? node.content : []);
const isInline = (node: Node) => node.type === "text" || node.type === "hardBreak";

function adapt(doc: RichTextDoc, notice: string): { doc: RichTextDoc; unknown: Set<string> } {
  const unknown = new Set<string>();
  const noticeText: RichTextText = { type: "text", text: notice, marks: [{ type: "italic" }] };

  function inline(nodes: Node[]): RichTextInline[] {
    return nodes.flatMap((n): RichTextInline[] => {
      if (n.type === "hardBreak") return [{ type: "hardBreak" }];
      if (n.type === "text") {
        const marks = (n.marks ?? []).filter((m) => MARKS.has(m.type) || !unknown.add(`mark ${m.type}`));
        return [{ type: "text", text: String(n.text ?? ""), ...(marks.length ? { marks } : {}) }];
      }
      unknown.add(`inline node ${String(n.type)}`);
      if (typeof n.text === "string" && n.text) return [{ type: "text", text: n.text }];
      const inside = inline(childrenOf(n));
      return inside.length ? inside : [noticeText];
    });
  }

  /** What's inside an unknown node, as blocks. */
  function inside(node: Node): RichTextBlock[] {
    unknown.add(`block ${String(node.type)}`);
    const children = childrenOf(node);
    if (children.some(isInline)) return [{ type: "paragraph", content: inline(children) }];
    if (children.length) return blocks(children);
    if (typeof node.text === "string" && node.text) return [{ type: "paragraph", content: [{ type: "text", text: node.text }] }];
    return [{ type: "paragraph", content: [noticeText] }];
  }

  const blocks = (nodes: Node[]) => nodes.flatMap(block);
  /** The content of a list item, row or cell; one of another type keeps its place. */
  const slot = (node: Node, type: string) => (node.type === type ? blocks(childrenOf(node)) : inside(node));

  function block(node: Node): RichTextBlock[] {
    if (!BLOCKS.has(node.type)) return inside(node);
    const children = childrenOf(node);
    switch (node.type as RichTextBlock["type"]) {
      case "paragraph":
      case "heading":
        return [{ ...node, content: inline(children) } as RichTextBlock];
      case "codeBlock":
        return [{ ...node, content: inline(children).filter((n) => n.type === "text") } as RichTextBlock];
      case "blockquote":
        return [{ type: "blockquote", content: blocks(children) }];
      case "bulletList":
      case "orderedList":
        return [
          { ...node, content: children.map((item): RichTextListItem => ({ type: "listItem", content: slot(item, "listItem") })) } as RichTextBlock,
        ];
      case "table":
        return [
          {
            type: "table",
            content: children.map((row): RichTextTableRow => ({
              type: "tableRow",
              content:
                row.type === "tableRow"
                  ? childrenOf(row).map((cell): RichTextTableCell => {
                      const type = cell.type === "tableHeader" ? "tableHeader" : "tableCell";
                      return { type, content: slot(cell, type) };
                    })
                  : [{ type: "tableCell", content: inside(row) }],
            })),
          },
        ];
    }
  }

  return { doc: { type: "doc", content: blocks(doc.content) }, unknown };
}

/** The document as this build can show it. `notice` stands in for a part with nothing to read. */
export function readableDoc(doc: RichTextDoc, notice: string): RichTextDoc {
  const read = adapt(doc, notice);
  if (!read.unknown.size) return doc;
  for (const what of read.unknown) warnUnknown("rich text", what);
  return read.doc;
}

/** True when saving this document from here would lose something this build doesn't know. */
export function hasUnknownRichText(doc: RichTextDoc | null | undefined): boolean {
  return !!doc && adapt(doc, "").unknown.size > 0;
}
