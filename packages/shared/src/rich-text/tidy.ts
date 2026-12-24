import type { RichTextBlock, RichTextDoc, RichTextInline, RichTextListItem, RichTextTable, RichTextText } from "./schema";

/**
 * Blank space nobody needs (#443).
 *
 * `tidyDoc` runs when a document is saved (`sanitizeRichText`) and when a
 * stored one is read. It keeps every word, all formatting and code
 * indentation, and running it twice changes nothing.
 *
 * Nodes this build doesn't know (#444) count as content and stay as they are.
 */
const KEEP = {
  /** Line breaks in a row inside a paragraph: one empty line. */
  lineBreaks: 2,
  /** Empty lines in a row inside code. */
  codeBlankLines: 2,
  /** Spaces in a row outside code. */
  spaces: 4,
} as const;

const LINE_BREAK = /\r\n?|[\n\v\f\u2028\u2029]/;
const PIECES = /\r\n?|[\n\v\f\u2028\u2029]|\s|\S+/g;

type AnyNode = { type?: unknown; text?: unknown; content?: unknown };
const childrenOf = (node: AnyNode): AnyNode[] => (Array.isArray(node.content) ? node.content : []);
const CONTAINERS = new Set<unknown>([
  "paragraph",
  "heading",
  "codeBlock",
  "blockquote",
  "bulletList",
  "orderedList",
  "listItem",
  "table",
  "tableRow",
  "tableCell",
  "tableHeader",
]);

/** True when there is something to read, or something this build doesn't know. */
function hasContent(node: AnyNode): boolean {
  if (node.type === "text") return typeof node.text === "string" && node.text.trim().length > 0;
  if (node.type === "hardBreak") return false;
  return !CONTAINERS.has(node.type) || childrenOf(node).some(hasContent);
}

const isBlankParagraph = (b: RichTextBlock | undefined) => b?.type === "paragraph" && !hasContent(b);

/** Without blank space at both ends, and with long runs of it in the middle shortened. */
function tidyInline(nodes: RichTextInline[]): RichTextInline[] {
  const out: RichTextInline[] = [];
  let started = false;
  let breaks = 0;
  let spaces = 0;
  const keepBreak = () => {
    if (!started || breaks >= KEEP.lineBreaks) return false;
    breaks++;
    spaces = 0;
    return true;
  };
  const withText = (n: RichTextText, text: string) => text && out.push(text === n.text ? n : { ...n, text });

  for (const n of nodes) {
    if (n.type === "hardBreak") {
      if (keepBreak()) out.push(n);
    } else if (n.type === "text") {
      let text = "";
      for (const piece of n.text.match(PIECES) ?? []) {
        if (LINE_BREAK.test(piece)) {
          if (keepBreak()) text += piece;
        } else if (!piece.trim()) {
          if (started && spaces++ < KEEP.spaces) text += piece;
        } else {
          started = true;
          breaks = spaces = 0;
          text += piece;
        }
      }
      withText(n, text);
    } else {
      started = true;
      breaks = spaces = 0;
      out.push(n);
    }
  }

  while (out.length && !hasContent(out[out.length - 1])) out.pop();
  const last = out[out.length - 1];
  if (last?.type === "text") {
    out.pop();
    withText(last, last.text.trimEnd());
  }
  return out;
}

function tidyCode(nodes: RichTextText[]): RichTextText[] {
  if (!nodes.every((n) => n.type === "text")) return nodes;
  const lines: string[] = [];
  let blank = 0;
  for (const line of nodes.map((n) => n.text).join("").split(LINE_BREAK)) {
    if (line.trim()) {
      // Blank lines count only between two lines of code, so none stay at the ends.
      if (lines.length) lines.push(...Array<string>(Math.min(blank, KEEP.codeBlankLines)).fill(""));
      lines.push(line);
      blank = 0;
    } else blank++;
  }
  const text = lines.join("\n");
  return text ? [{ type: "text", text }] : [];
}

/** The same block, or null when nothing is left of it. */
function tidyBlock(b: RichTextBlock): RichTextBlock | null {
  switch (b.type) {
    case "paragraph": {
      const content = tidyInline(b.content ?? []);
      return content.length ? { ...b, content } : { type: "paragraph" };
    }
    case "heading": {
      const content = tidyInline(b.content ?? []);
      return content.length ? { ...b, content } : null;
    }
    case "codeBlock": {
      const content = tidyCode(b.content ?? []);
      return content.length ? { ...b, content } : null;
    }
    case "blockquote":
      return hasContent(b) ? { ...b, content: tidyBlocks(b.content) } : null;
    case "bulletList":
    case "orderedList":
      return { ...b, content: b.content.map(tidyItem) };
    case "table":
      return hasContent(b) ? tidyTable(b) : null;
    default:
      return b;
  }
}

function tidyBlocks(blocks: RichTextBlock[]): RichTextBlock[] {
  const out: RichTextBlock[] = [];
  for (const block of blocks) {
    const b = tidyBlock(block);
    if (!b || (isBlankParagraph(b) && (!out.length || isBlankParagraph(out[out.length - 1])))) continue;
    out.push(b);
  }
  if (isBlankParagraph(out[out.length - 1])) out.pop();
  return out;
}

/** Items and cells always hold at least a paragraph. */
const orParagraph = (blocks: RichTextBlock[]): RichTextBlock[] => (blocks.length ? blocks : [{ type: "paragraph" }]);

function tidyItem(item: RichTextListItem): RichTextListItem {
  if (item.type !== "listItem") return item;
  const content = orParagraph(tidyBlocks(item.content));
  // The editors need a paragraph first, so an empty one before a nested list or code stays.
  const lead = isBlankParagraph(item.content[0]) && content[0].type !== "paragraph";
  return { ...item, content: lead ? [{ type: "paragraph" }, ...content] : content };
}

function tidyTable(table: RichTextTable): RichTextTable {
  return {
    ...table,
    content: table.content.map((row) =>
      row.type !== "tableRow"
        ? row
        : {
            ...row,
            content: row.content.map((cell) =>
              cell.type === "tableCell" || cell.type === "tableHeader" ? { ...cell, content: orParagraph(tidyBlocks(cell.content)) } : cell
            ),
          }
    ),
  };
}

/** The document without blank space nobody needs. Pure: returns a new document. */
export function tidyDoc(doc: RichTextDoc): RichTextDoc {
  return { ...doc, content: tidyBlocks(doc.content) };
}
