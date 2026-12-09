import type { RichTextBlock, RichTextDoc, RichTextInline } from "./schema";

/**
 * Plain text of a document, as stored in `Post.body`.
 *
 * Search, previews, notifications and analytics read this text, so it keeps
 * every word (spoilers included) and turns structure into simple separators:
 * blank lines between blocks, "- " / "1. " for list items (nested items are
 * indented) and tabs between table cells.
 */
export function toPlainText(doc: RichTextDoc | null | undefined): string {
  if (!doc) return "";
  return blocksText(doc.content).trim();
}

function inlineText(nodes: RichTextInline[] | undefined): string {
  return (nodes ?? []).map((n) => (n.type === "text" ? n.text : "\n")).join("");
}

function blocksText(blocks: RichTextBlock[]): string {
  return blocks
    .map(blockText)
    .filter((t) => t.length > 0)
    .join("\n\n");
}

function blockText(b: RichTextBlock): string {
  switch (b.type) {
    case "paragraph":
    case "heading":
      return inlineText(b.content);
    case "codeBlock":
      return (b.content ?? []).map((t) => t.text).join("");
    case "blockquote":
      return blocksText(b.content);
    case "bulletList":
    case "orderedList": {
      const start = b.type === "orderedList" ? (b.attrs?.start ?? 1) : 1;
      return b.content
        .map((item, i) => {
          const bullet = b.type === "orderedList" ? `${start + i}. ` : "- ";
          const [first = "", ...rest] = blocksText(item.content).replace(/\n\n/g, "\n").split("\n");
          return [bullet + first, ...rest.map((line) => "  " + line)].join("\n");
        })
        .join("\n");
    }
    case "table":
      return b.content
        .map((row) => row.content.map((cell) => blocksText(cell.content).replace(/\s+/g, " ")).join("\t"))
        .join("\n");
  }
}

/** Wraps plain text in a document: one paragraph per line, blank lines dropped. */
export function fromPlainText(text: string): RichTextDoc | null {
  const content: RichTextBlock[] = text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line) => line.length > 0)
    .map((line) => ({ type: "paragraph", content: [{ type: "text", text: line }] }));
  return content.length ? { type: "doc", content } : null;
}
