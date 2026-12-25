import { inlineRuns } from "./inline-runs";
import type { RichTextBlock, RichTextDoc, RichTextInline } from "./schema";

/**
 * Plain text of a document, as stored in `Post.body`.
 *
 * Search, moderation and analytics read this text, so it keeps every word
 * (spoilers included): never show it as a preview, see `toPreviewText`. It
 * turns structure into simple separators: blank lines between blocks,
 * "- " / "1. " for list items (nested items are indented) and tabs between
 * table cells.
 */
export function toPlainText(doc: RichTextDoc | null | undefined): string {
  return doc ? blocksText(doc.content, inlineText).trim() : "";
}

/** Stands in for a spoiler wherever a post or comment is shown as plain text (#418). */
export const SPOILER_MARKER = "[spoiler]";

/**
 * The plain text with each spoiler replaced by `SPOILER_MARKER`, as stored
 * in `previewText` (#418), or null when nothing is hidden: previews then
 * show `body`.
 */
export function toPreviewText(doc: RichTextDoc | null | undefined): string | null {
  if (!doc) return null;
  const text = blocksText(doc.content, inlineWithoutSpoilers).trim();
  return text === toPlainText(doc) ? null : text;
}

type InlineText = (nodes: RichTextInline[] | undefined) => string;

const inlineText: InlineText = (nodes) => (nodes ?? []).map((n) => (n.type === "text" ? n.text : "\n")).join("");

/** Neighbouring spoiler pieces become one marker, links or not. Spaces at the edges stay, so words don't run together. */
const inlineWithoutSpoilers: InlineText = (nodes) => {
  const unlinked = nodes?.map((n) => (n.type === "text" ? { ...n, marks: n.marks?.filter((m) => m.type !== "link") } : n));
  return inlineRuns(unlinked)
    .map((run) => (run.type === "spoiler" ? inlineText(run.parts).replace(/\S(?:[\s\S]*\S)?/, SPOILER_MARKER) : inlineText([run])))
    .join("");
};

function blocksText(blocks: RichTextBlock[], inline: InlineText): string {
  return blocks
    .map((b) => blockText(b, inline))
    .filter((t) => t.length > 0)
    .join("\n\n");
}

function blockText(b: RichTextBlock, inline: InlineText): string {
  switch (b.type) {
    case "paragraph":
    case "heading":
      return inline(b.content);
    case "codeBlock":
      return (b.content ?? []).map((t) => t.text).join("");
    case "blockquote":
      return blocksText(b.content, inline);
    case "bulletList":
    case "orderedList": {
      const start = b.type === "orderedList" ? (b.attrs?.start ?? 1) : 1;
      return b.content
        .map((item, i) => {
          const bullet = b.type === "orderedList" ? `${start + i}. ` : "- ";
          const [first = "", ...rest] = blocksText(item.content, inline).replace(/\n\n/g, "\n").split("\n");
          return [bullet + first, ...rest.map((line) => "  " + line)].join("\n");
        })
        .join("\n");
    }
    case "table":
      return b.content
        .map((row) => row.content.map((cell) => blocksText(cell.content, inline).replace(/\s+/g, " ")).join("\t"))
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
