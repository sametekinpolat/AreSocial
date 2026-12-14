import {
  BODY_HEADING_LEVEL,
  type MarkType,
  type RichTextBlock,
  type RichTextDoc,
  type RichTextInline,
  type RichTextListItem,
  type RichTextMark,
  type RichTextTable,
  type RichTextText,
} from "../schema";

/**
 * The app's editor (#180) is a native rich-text input
 * (`react-native-enriched-html`): it styles text as you type, with no
 * JavaScript round trip, and reads and writes a small HTML dialect. This
 * file converts between that HTML and the `RichTextDoc` posts are stored as.
 *
 * Its HTML: `<html>` around block tags, one per line: `<p>`, `<br>` (an empty
 * line), `<h1>`–`<h6>`, `<ul>`/`<ol>` with `<li>`, `<blockquote>` and
 * `<codeblock>` holding `<p>` lines. Inline: `<b> <i> <u> <s> <code>`,
 * `<a href>` and `<span style>`. Posts have two marks it lacks, carried as
 * custom styles: a spoiler is a span with a background colour (the editor
 * shades it), superscript a span with a font size. Tables can't be edited
 * in the input, so `splitForEditor` keeps them aside.
 *
 * Plain TypeScript with no DOM, so it runs in the app, on the web and on
 * the server. Whatever comes out still goes through `sanitizeRichText`.
 */

/** The shade a spoiler gets in the editor. Any span with a background reads back as a spoiler. */
export const SPOILER_STYLE = { backgroundColor: "#8A8F98" } as const;
/** Superscript has no editor tag; existing superscript survives as a small-text span. */
const SUPERSCRIPT_FONT_SIZE = 11;

/* ── Doc → editor HTML ────────────────────────────────────────────────── */

const escapeText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeAttr = (s: string) => escapeText(s).replace(/"/g, "&quot;");

// Outermost first: a link wraps the rest, like the web's.
const OPEN_ORDER: MarkType[] = ["link", "spoiler", "superscript", "bold", "italic", "strike", "code"];

function openTag(m: RichTextMark): string {
  switch (m.type) {
    case "bold":
      return "<b>";
    case "italic":
      return "<i>";
    case "strike":
      return "<s>";
    case "code":
      return "<code>";
    case "link":
      return `<a href="${escapeAttr(m.attrs.href)}">`;
    case "spoiler":
      return `<span style="background-color: ${SPOILER_STYLE.backgroundColor};">`;
    case "superscript":
      return `<span style="font-size: ${SUPERSCRIPT_FONT_SIZE}px;">`;
  }
}

const closeTag = (m: RichTextMark) =>
  ({ bold: "</b>", italic: "</i>", strike: "</s>", code: "</code>", link: "</a>", spoiler: "</span>", superscript: "</span>" })[m.type];

/**
 * Inline content as one line of editor HTML. A line can't hold a hard break,
 * so here it becomes a space: for headings and list items, where a new line
 * would mean a new block. Paragraphs and quotes use `inlineLines`.
 */
function inlineHtml(nodes: RichTextInline[] | undefined, plain = false): string {
  return (nodes ?? [])
    .map((n) => {
      if (n.type === "hardBreak") return " ";
      const marks = plain ? [] : [...(n.marks ?? [])].sort((a, b) => OPEN_ORDER.indexOf(a.type) - OPEN_ORDER.indexOf(b.type));
      return marks.map(openTag).join("") + escapeText(n.text) + [...marks].reverse().map(closeTag).join("");
    })
    .join("");
}

/** Inline content split at its hard breaks: each break starts a new line, as it reads on the web. */
function inlineLines(nodes: RichTextInline[] | undefined): string[] {
  const lines: RichTextInline[][] = [[]];
  for (const n of nodes ?? []) {
    if (n.type === "hardBreak") lines.push([]);
    else lines[lines.length - 1].push(n);
  }
  return lines.map((l) => inlineHtml(l));
}

/** A block's lines of inline HTML, for places that hold lines (list items, quotes). */
function blockLines(b: RichTextBlock): string[] {
  switch (b.type) {
    case "paragraph":
      return inlineLines(b.content);
    case "heading":
      return [inlineHtml(b.content, true)];
    case "codeBlock":
      return (b.content ?? []).map((t) => t.text).join("").split("\n").map(escapeText);
    case "blockquote":
      return b.content.flatMap(blockLines);
    case "bulletList":
    case "orderedList":
      // One line per item part: a hard break stays inside its item as a space.
      return b.content.flatMap((item) => item.content.flatMap((part) => (part.type === "paragraph" ? [inlineHtml(part.content)] : blockLines(part))));
    case "table":
      return [];
  }
}

const line = (html: string) => (html ? `<p>${html}</p>` : "<br>");

function blockHtml(b: RichTextBlock): string {
  switch (b.type) {
    case "paragraph":
      return inlineLines(b.content).map(line).join("\n");
    case "heading":
      // Headings stand alone: no other formatting inside them.
      return `<h${BODY_HEADING_LEVEL}>${inlineHtml(b.content, true)}</h${BODY_HEADING_LEVEL}>`;
    case "codeBlock":
      return `<codeblock>\n${blockLines(b).map((l) => `<p>${l}</p>`).join("\n")}\n</codeblock>`;
    case "blockquote":
      return `<blockquote>\n${blockLines(b).map((l) => `<p>${l}</p>`).join("\n")}\n</blockquote>`;
    case "bulletList":
    case "orderedList": {
      // One level of items: nested lists and extra paragraphs become items of their own.
      const tag = b.type === "bulletList" ? "ul" : "ol";
      const items = blockLines(b);
      return `<${tag}>\n${items.map((i) => `<li>${i}</li>`).join("\n")}\n</${tag}>`;
    }
    case "table":
      return "";
  }
}

export function docToEditorHtml(blocks: RichTextBlock[]): string {
  const body = blocks.map(blockHtml).filter(Boolean);
  return `<html>\n${(body.length ? body : ["<p></p>"]).join("\n")}\n</html>`;
}

/** A post body for the editor: text parts as editor HTML, with tables kept aside between them. */
export type EditorPart = { kind: "html"; html: string } | { kind: "table"; table: RichTextTable };

/**
 * Splits a post into what the editor can edit (HTML) and its tables, which
 * the app shows as they are and saves back in place. A new post is one
 * HTML part.
 */
export function splitForEditor(doc: RichTextDoc | null | undefined): EditorPart[] {
  const parts: EditorPart[] = [];
  let run: RichTextBlock[] = [];
  const flush = () => {
    parts.push({ kind: "html", html: docToEditorHtml(run) });
    run = [];
  };
  for (const b of doc?.content ?? []) {
    if (b.type === "table") {
      if (run.length || !parts.length || parts[parts.length - 1].kind === "table") flush();
      parts.push({ kind: "table", table: b });
    } else run.push(b);
  }
  if (run.length || !parts.length || parts[parts.length - 1].kind === "table") flush();
  return parts;
}

/* ── Editor HTML → doc ────────────────────────────────────────────────── */

type Token = { kind: "open"; tag: string; attrs: Record<string, string> } | { kind: "close"; tag: string } | { kind: "text"; text: string };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decode(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] === "#") {
      const code = name[1] === "x" || name[1] === "X" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
}

function tokenize(html: string): Token[] {
  const tokens: Token[] = [];
  const re = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*?)(\/?)>|([^<]+)|(<)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    if (m[5] !== undefined || m[6] !== undefined) {
      tokens.push({ kind: "text", text: decode(m[5] ?? m[6]) });
      continue;
    }
    const tag = m[2].toLowerCase();
    if (m[1]) {
      tokens.push({ kind: "close", tag });
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const a of m[3].matchAll(/([a-zA-Z-]+)\s*=\s*"([^"]*)"/g)) attrs[a[1].toLowerCase()] = decode(a[2]);
    tokens.push({ kind: "open", tag, attrs });
    if (m[4] || tag === "br" || tag === "img") tokens.push({ kind: "close", tag });
  }
  return tokens;
}

/** The mark an inline tag stands for, if any. Underline isn't a post mark, so it's dropped. */
function markFor(tag: string, attrs: Record<string, string>): RichTextMark | null {
  switch (tag) {
    case "b":
    case "strong":
      return { type: "bold" };
    case "i":
    case "em":
      return { type: "italic" };
    case "s":
    case "del":
    case "strike":
      return { type: "strike" };
    case "code":
      return { type: "code" };
    case "a":
      return attrs.href ? { type: "link", attrs: { href: attrs.href } } : null;
    case "span": {
      const style = (attrs.style ?? "").toLowerCase();
      if (/background-color\s*:/.test(style)) return { type: "spoiler" };
      if (/font-size\s*:/.test(style)) return { type: "superscript" };
      return null;
    }
    case "sup":
      return { type: "superscript" };
    default:
      return null;
  }
}

const BLOCK_TAGS = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "blockquote", "codeblock", "br", "html", "body"]);

/** Collects inline text and marks until the closing tag of the line. */
class LineReader {
  nodes: RichTextText[] = [];
  private marks: { tag: string; mark: RichTextMark | null }[] = [];

  open(tag: string, attrs: Record<string, string>) {
    this.marks.push({ tag, mark: markFor(tag, attrs) });
  }
  close(tag: string) {
    const i = this.marks.map((m) => m.tag).lastIndexOf(tag);
    if (i >= 0) this.marks.splice(i, 1);
  }
  text(text: string) {
    if (!text) return;
    const seen = new Set<string>();
    const marks: RichTextMark[] = [];
    for (const { mark } of this.marks) {
      if (mark && !seen.has(mark.type)) {
        seen.add(mark.type);
        marks.push(mark);
      }
    }
    this.nodes.push(marks.length ? { type: "text", text, marks } : { type: "text", text });
  }
}

function plain(nodes: RichTextText[]): RichTextText[] {
  return nodes.map((n) => ({ type: "text", text: n.text }));
}

/** Reads the editor's HTML back into blocks. */
export function editorHtmlToBlocks(html: string): RichTextBlock[] {
  const tokens = tokenize(html);
  const blocks: RichTextBlock[] = [];
  let container: { tag: "ul" | "ol" | "blockquote" | "codeblock"; lines: RichTextText[][] } | null = null;
  let reader: LineReader | null = null;
  let lineTag: string | null = null;

  const endContainer = () => {
    if (!container) return;
    const lines = container.lines;
    if (container.tag === "codeblock") {
      const text = lines.map((l) => l.map((n) => n.text).join("")).join("\n");
      blocks.push(text ? { type: "codeBlock", attrs: { language: null }, content: [{ type: "text", text }] } : { type: "codeBlock", attrs: { language: null } });
    } else if (container.tag === "blockquote") {
      if (lines.length) blocks.push({ type: "blockquote", content: lines.map(paragraphOf) });
    } else if (lines.length) {
      const items: RichTextListItem[] = lines.map((l) => ({ type: "listItem", content: [paragraphOf(l)] }));
      blocks.push(container.tag === "ul" ? { type: "bulletList", content: items } : { type: "orderedList", attrs: { start: 1 }, content: items });
    }
    container = null;
  };

  const endLine = () => {
    if (!reader || !lineTag) return;
    const nodes = reader.nodes;
    if (container) container.lines.push(container.tag === "codeblock" ? plain(nodes) : nodes);
    else if (/^h[1-6]$/.test(lineTag)) {
      const content = plain(nodes);
      blocks.push(content.length ? { type: "heading", attrs: { level: BODY_HEADING_LEVEL }, content } : { type: "heading", attrs: { level: BODY_HEADING_LEVEL } });
    } else blocks.push(paragraphOf(nodes));
    reader = null;
    lineTag = null;
  };

  for (const t of tokens) {
    if (t.kind === "text") {
      if (reader) reader.text(t.text);
      else if (t.text.trim()) {
        // Stray text outside any line: give it a line of its own.
        reader = new LineReader();
        lineTag = "p";
        reader.text(t.text);
      }
      continue;
    }
    if (!BLOCK_TAGS.has(t.tag)) {
      if (reader) {
        if (t.kind === "open") reader.open(t.tag, t.attrs);
        else reader.close(t.tag);
      }
      continue;
    }
    if (t.kind === "open") {
      switch (t.tag) {
        case "ul":
        case "ol":
        case "blockquote":
        case "codeblock":
          endLine();
          endContainer();
          container = { tag: t.tag, lines: [] };
          break;
        case "br":
          if (!reader && !container) blocks.push({ type: "paragraph" });
          else if (!reader && container) container.lines.push([]);
          break;
        case "p":
        case "li":
        case "h1":
        case "h2":
        case "h3":
        case "h4":
        case "h5":
        case "h6":
          // A heading or paragraph inside a list item stays part of that item's line.
          if (reader && lineTag === "li") break;
          endLine();
          reader = new LineReader();
          lineTag = t.tag;
          break;
      }
    } else if (t.tag === lineTag) endLine();
    else if (container && t.tag === container.tag) {
      endLine();
      endContainer();
    }
  }
  endLine();
  endContainer();
  return blocks;
}

function paragraphOf(nodes: RichTextText[]): RichTextBlock {
  return nodes.length ? { type: "paragraph", content: nodes } : { type: "paragraph" };
}

/**
 * Puts the editor's parts back together as one document, in order. Empty
 * lines at the very end are only where the caret rested, so they're dropped.
 */
export function joinEditorParts(parts: EditorPart[]): RichTextDoc {
  const content: RichTextBlock[] = [];
  for (const p of parts) {
    if (p.kind === "table") content.push(p.table);
    else content.push(...editorHtmlToBlocks(p.html));
  }
  while (content.length) {
    const last = content[content.length - 1];
    if (last.type === "paragraph" && !last.content?.length) content.pop();
    else break;
  }
  return { type: "doc", content };
}
