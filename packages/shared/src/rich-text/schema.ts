/**
 * Rich text documents for post bodies.
 *
 * The editor (TipTap/ProseMirror) produces a JSON tree; that tree is the
 * source of truth we store in `Post.content`. Everything here is plain
 * TypeScript with no React or editor imports, so the server, the web renderer
 * and a future mobile client all share one definition.
 *
 * Only the nodes and marks listed below are accepted. `sanitizeRichText`
 * rebuilds a clean document from untrusted input: unknown nodes, marks and
 * attributes are dropped, link targets are checked, size limits apply and
 * blank space nobody needs is removed (`tidyDoc`).
 */

import { tidyDoc } from "./tidy";

export const RICH_TEXT_LIMITS = {
  /** Deepest nesting allowed (doc > list > item > paragraph > …). */
  maxDepth: 12,
  /** Total nodes in one document, a guard against pathological input. */
  maxNodes: 4000,
  maxTableRows: 30,
  maxTableCols: 8,
  maxLinkLength: 2048,
  maxCodeLanguageLength: 32,
} as const;

/** Body headings are one size below the post title, so only one level exists. */
export const BODY_HEADING_LEVEL = 2;

export const MARK_TYPES = ["bold", "italic", "strike", "superscript", "code", "link", "spoiler"] as const;
export type MarkType = (typeof MARK_TYPES)[number];

export type RichTextMark =
  | { type: Exclude<MarkType, "link"> }
  | { type: "link"; attrs: { href: string } };

export type RichTextText = { type: "text"; text: string; marks?: RichTextMark[] };
export type RichTextHardBreak = { type: "hardBreak" };
export type RichTextInline = RichTextText | RichTextHardBreak;

export type RichTextParagraph = { type: "paragraph"; content?: RichTextInline[] };
export type RichTextHeading = {
  type: "heading";
  attrs: { level: typeof BODY_HEADING_LEVEL };
  content?: RichTextInline[];
};
export type RichTextCodeBlock = {
  type: "codeBlock";
  attrs?: { language: string | null };
  content?: RichTextText[];
};
export type RichTextListItem = { type: "listItem"; content: RichTextBlock[] };
export type RichTextBulletList = { type: "bulletList"; content: RichTextListItem[] };
export type RichTextOrderedList = {
  type: "orderedList";
  attrs?: { start: number };
  content: RichTextListItem[];
};
export type RichTextBlockquote = { type: "blockquote"; content: RichTextBlock[] };
export type RichTextTableCell = {
  type: "tableCell" | "tableHeader";
  content: RichTextBlock[];
};
export type RichTextTableRow = { type: "tableRow"; content: RichTextTableCell[] };
export type RichTextTable = { type: "table"; content: RichTextTableRow[] };

export type RichTextBlock =
  | RichTextParagraph
  | RichTextHeading
  | RichTextCodeBlock
  | RichTextBulletList
  | RichTextOrderedList
  | RichTextBlockquote
  | RichTextTable;

export type RichTextDoc = { type: "doc"; content: RichTextBlock[] };

export type RichTextNode =
  | RichTextDoc
  | RichTextBlock
  | RichTextListItem
  | RichTextTableRow
  | RichTextTableCell
  | RichTextInline;

/** Only web links; `javascript:`, `data:` and friends never reach a page. */
export function isSafeHref(href: unknown): href is string {
  if (typeof href !== "string" || href.length === 0 || href.length > RICH_TEXT_LIMITS.maxLinkLength) {
    return false;
  }
  try {
    const url = new URL(href);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

/** Accepts "example.com/path" as typed by people and returns a full https URL. */
export function normalizeHref(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const withScheme = /^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return isSafeHref(withScheme) ? withScheme : null;
}

export class RichTextError extends Error {}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const children = (node: Obj): unknown[] => (Array.isArray(node.content) ? node.content : []);

/**
 * Validates untrusted editor JSON and returns a clean copy that contains only
 * allowed structure. Returns `null` for an empty document. Throws
 * `RichTextError` with a user-facing message when the input is unusable;
 * `label` names the field in it ("Post content", "Comment").
 */
export function sanitizeRichText(input: unknown, label = "Post content"): RichTextDoc | null {
  if (input === null || input === undefined || input === "") return null;
  if (!isObj(input) || input.type !== "doc") throw new RichTextError(`${label} is not valid.`);

  let nodeCount = 0;
  const count = (depth: number) => {
    nodeCount += 1;
    if (nodeCount > RICH_TEXT_LIMITS.maxNodes) throw new RichTextError(`${label} is too long.`);
    if (depth > RICH_TEXT_LIMITS.maxDepth) throw new RichTextError(`${label} is nested too deeply.`);
  };

  function marks(raw: unknown, inCode: boolean): RichTextMark[] | undefined {
    if (!Array.isArray(raw) || inCode) return undefined;
    const seen = new Set<string>();
    const out: RichTextMark[] = [];
    for (const m of raw) {
      if (!isObj(m) || typeof m.type !== "string" || seen.has(m.type)) continue;
      if (!(MARK_TYPES as readonly string[]).includes(m.type)) continue;
      if (m.type === "link") {
        const href = isObj(m.attrs) ? m.attrs.href : undefined;
        if (!isSafeHref(href)) continue; // drop the link, keep the text
        out.push({ type: "link", attrs: { href } });
      } else {
        out.push({ type: m.type as Exclude<MarkType, "link"> });
      }
      seen.add(m.type);
    }
    return out.length ? out : undefined;
  }

  function inline(raw: unknown[], depth: number, inCode = false): RichTextInline[] {
    const out: RichTextInline[] = [];
    for (const n of raw) {
      if (!isObj(n)) continue;
      count(depth);
      if (n.type === "text" && typeof n.text === "string" && n.text.length > 0) {
        const m = marks(n.marks, inCode);
        out.push(m ? { type: "text", text: n.text, marks: m } : { type: "text", text: n.text });
      } else if (n.type === "hardBreak" && !inCode) {
        out.push({ type: "hardBreak" });
      }
    }
    return out;
  }

  function withContent<T extends Obj>(node: T, content: unknown[]): T {
    return content.length ? { ...node, content } : node;
  }

  function block(n: unknown, depth: number): RichTextBlock | null {
    if (!isObj(n)) return null;
    count(depth);
    switch (n.type) {
      case "paragraph":
        return withContent({ type: "paragraph" }, inline(children(n), depth + 1)) as RichTextParagraph;
      case "heading":
        return withContent(
          { type: "heading", attrs: { level: BODY_HEADING_LEVEL } },
          inline(children(n), depth + 1)
        ) as RichTextHeading;
      case "codeBlock": {
        const lang = isObj(n.attrs) && typeof n.attrs.language === "string" ? n.attrs.language : null;
        const language =
          lang && lang.length <= RICH_TEXT_LIMITS.maxCodeLanguageLength && /^[\w+#.-]+$/.test(lang) ? lang : null;
        const text = inline(children(n), depth + 1, true).filter((c): c is RichTextText => c.type === "text");
        return withContent({ type: "codeBlock", attrs: { language } }, text) as RichTextCodeBlock;
      }
      case "bulletList":
      case "orderedList": {
        const items = listItems(children(n), depth + 1);
        if (!items.length) return null;
        if (n.type === "bulletList") return { type: "bulletList", content: items };
        const rawStart = isObj(n.attrs) ? Number(n.attrs.start) : 1;
        const start = Number.isInteger(rawStart) && rawStart > 0 && rawStart < 100000 ? rawStart : 1;
        return { type: "orderedList", attrs: { start }, content: items };
      }
      case "blockquote": {
        const content = blocks(children(n), depth + 1);
        return content.length ? { type: "blockquote", content } : null;
      }
      case "table":
        return table(n, depth);
      default:
        return null;
    }
  }

  function blocks(raw: unknown[], depth: number): RichTextBlock[] {
    return raw.map((n) => block(n, depth)).filter((b): b is RichTextBlock => b !== null);
  }

  function listItems(raw: unknown[], depth: number): RichTextListItem[] {
    const out: RichTextListItem[] = [];
    for (const n of raw) {
      if (!isObj(n) || n.type !== "listItem") continue;
      count(depth);
      const content = blocks(children(n), depth + 1);
      out.push({ type: "listItem", content: content.length ? content : [{ type: "paragraph" }] });
    }
    return out;
  }

  function table(n: Obj, depth: number): RichTextTable | null {
    const rows: RichTextTableRow[] = [];
    for (const r of children(n)) {
      if (!isObj(r) || r.type !== "tableRow") continue;
      count(depth + 1);
      if (rows.length >= RICH_TEXT_LIMITS.maxTableRows) throw new RichTextError(`Tables can have at most ${RICH_TEXT_LIMITS.maxTableRows} rows.`);
      const cells: RichTextTableCell[] = [];
      for (const c of children(r)) {
        if (!isObj(c) || (c.type !== "tableCell" && c.type !== "tableHeader")) continue;
        count(depth + 2);
        if (cells.length >= RICH_TEXT_LIMITS.maxTableCols) {
          throw new RichTextError(`Tables can have at most ${RICH_TEXT_LIMITS.maxTableCols} columns.`);
        }
        const content = blocks(children(c), depth + 3);
        cells.push({ type: c.type, content: content.length ? content : [{ type: "paragraph" }] });
      }
      if (cells.length) rows.push({ type: "tableRow", content: cells });
    }
    return rows.length ? { type: "table", content: rows } : null;
  }

  const content = blocks(children(input), 1);
  const doc = tidyDoc({ type: "doc", content });
  return isRichTextEmpty(doc) ? null : doc;
}

/** Nodes in a document, without the document itself: what `maxNodes` limits count. */
export function countNodes(doc: RichTextDoc): number {
  const count = (node: RichTextNode): number =>
    "content" in node && Array.isArray(node.content) ? (node.content as RichTextNode[]).reduce((n, c) => n + 1 + count(c), 0) : 0;
  return count(doc);
}

/** True when the document has no visible text and no table. */
export function isRichTextEmpty(doc: RichTextDoc | null | undefined): boolean {
  if (!doc) return true;
  const visit = (node: RichTextNode): boolean => {
    if (node.type === "text") return node.text.trim().length === 0;
    if (node.type === "table") return false;
    const content = "content" in node && Array.isArray(node.content) ? (node.content as RichTextNode[]) : [];
    return content.every(visit);
  };
  return visit(doc);
}
