import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { gfm } from "micromark-extension-gfm";
import type { PhrasingContent, RootContent } from "mdast";
import {
  BODY_HEADING_LEVEL,
  type RichTextBlock,
  type RichTextDoc,
  type RichTextInline,
  type RichTextListItem,
  type RichTextMark,
  type RichTextTableRow,
} from "./schema";

/**
 * Comment Markdown as a rich-text document (#178), so the app shows comments
 * with its native rich-text renderer, formatted like the web's
 * `MarkdownContent`. Parsed with the same parser as the web (remark + GFM).
 *
 * Raw HTML shows as text, like react-markdown without rehype-raw. Images
 * show their alt text. Links keep their address: renderers decide which
 * addresses are safe to open (the app opens only http and https).
 */
export function markdownToDoc(markdown: string): RichTextDoc {
  const tree = fromMarkdown(markdown, { extensions: [gfm()], mdastExtensions: [gfmFromMarkdown()] });
  const content = blocks(tree.children);
  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}

function blocks(nodes: RootContent[]): RichTextBlock[] {
  return nodes.flatMap((node): RichTextBlock[] => {
    switch (node.type) {
      case "paragraph":
        return [paragraph(inline(node.children))];
      case "heading":
        return [{ type: "heading", attrs: { level: BODY_HEADING_LEVEL }, content: inline(node.children) }];
      case "code":
        return [{ type: "codeBlock", attrs: { language: node.lang ?? null }, content: node.value ? [{ type: "text", text: node.value }] : [] }];
      case "blockquote": {
        const content = blocks(node.children);
        return content.length ? [{ type: "blockquote", content }] : [];
      }
      case "list": {
        const items = node.children.map((item): RichTextListItem => {
          const content = blocks(item.children);
          // Task lists: a box in front, like the web's checkbox.
          if (typeof item.checked === "boolean") {
            const box: RichTextInline = { type: "text", text: item.checked ? "☑ " : "☐ " };
            const first = content[0];
            if (first?.type === "paragraph") content[0] = { ...first, content: [box, ...(first.content ?? [])] };
            else content.unshift(paragraph([box]));
          }
          return { type: "listItem", content: content.length ? content : [{ type: "paragraph" }] };
        });
        if (!items.length) return [];
        return node.ordered
          ? [{ type: "orderedList", attrs: { start: node.start ?? 1 }, content: items }]
          : [{ type: "bulletList", content: items }];
      }
      case "table": {
        const rows = node.children.map(
          (row, r): RichTextTableRow => ({
            type: "tableRow",
            content: row.children.map((cell) => ({
              type: r === 0 ? "tableHeader" : "tableCell",
              content: [paragraph(inline(cell.children))],
            })),
          })
        );
        return rows.length ? [{ type: "table", content: rows }] : [];
      }
      case "html":
        return [paragraph([{ type: "text", text: node.value }])];
      case "thematicBreak":
        return [paragraph([{ type: "text", text: "—" }])];
      default:
        return [];
    }
  });
}

function paragraph(content: RichTextInline[]): RichTextBlock {
  return content.length ? { type: "paragraph", content } : { type: "paragraph" };
}

/** Phrasing nodes as text runs; marks collect from the outside in. */
function inline(nodes: PhrasingContent[], marks: RichTextMark[] = []): RichTextInline[] {
  const text = (value: string, extra: RichTextMark[] = []): RichTextInline[] => {
    const all = [...marks, ...extra];
    return value ? [all.length ? { type: "text", text: value, marks: all } : { type: "text", text: value }] : [];
  };
  return nodes.flatMap((node): RichTextInline[] => {
    switch (node.type) {
      case "text":
        return text(node.value);
      case "strong":
        return inline(node.children, [...marks, { type: "bold" }]);
      case "emphasis":
        return inline(node.children, [...marks, { type: "italic" }]);
      case "delete":
        return inline(node.children, [...marks, { type: "strike" }]);
      case "inlineCode":
        return text(node.value, [{ type: "code" }]);
      case "link":
        return inline(node.children, [...marks.filter((m) => m.type !== "link"), { type: "link", attrs: { href: node.url } }]);
      case "image":
        return node.alt ? text(`[${node.alt}]`) : [];
      case "break":
        return [{ type: "hardBreak" }];
      case "html":
        return text(node.value);
      default:
        return [];
    }
  });
}
