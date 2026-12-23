import { sortMarks } from "../inline-runs";
import type { RichTextBlock, RichTextDoc, RichTextListItem, RichTextText } from "../schema";
import { docToEditorHtml, editorHtmlToBlocks } from "./html";

/**
 * A post body as the app's editor holds it, and back (#180, #434).
 *
 * The native field holds less than a post can: one level of lists, quotes
 * made of plain lines, no tables. So blocks with a table are kept aside, and
 * every other block remembers what it was: on the way back, a block whose
 * lines are all still there is saved exactly as it was, and only what the
 * author changed takes the field's simpler form.
 */

export type EditorPart =
  | {
      kind: "html";
      html: string;
      /** The post's blocks this text was made from. */
      blocks?: RichTextBlock[];
      /** The field's own HTML for them, before any edit: it may write the same text differently. */
      opened?: string;
    }
  /** A block the field can't hold, shown as it is and saved back in place. */
  | { kind: "kept"; block: RichTextBlock };

/** For the author, when saving will simplify a block they changed. */
export const SIMPLIFIED_NOTICE = "Some formatting in the part you changed will be simplified. Edit on the web to keep it.";

function hasTable(b: RichTextBlock): boolean {
  switch (b.type) {
    case "table":
      return true;
    case "blockquote":
      return b.content.some(hasTable);
    case "bulletList":
    case "orderedList":
      return b.content.some((item) => item.content.some(hasTable));
    default:
      return false;
  }
}

/**
 * Splits a post into what the editor can edit (HTML) and the blocks with a
 * table, which the app shows as they are. A new post is one HTML part.
 */
export function splitForEditor(doc: RichTextDoc | null | undefined): EditorPart[] {
  const parts: EditorPart[] = [];
  let run: RichTextBlock[] = [];
  const flush = () => {
    parts.push({ kind: "html", html: docToEditorHtml(run), blocks: run });
    run = [];
  };
  for (const b of doc?.content ?? []) {
    if (hasTable(b)) {
      if (run.length || !parts.length || parts[parts.length - 1].kind === "kept") flush();
      parts.push({ kind: "kept", block: b });
    } else run.push(b);
  }
  if (run.length || !parts.length || parts[parts.length - 1].kind === "kept") flush();
  return parts;
}

/**
 * Puts the editor's parts back together as one document, in order.
 * `simplified`: a block the author changed loses formatting this way.
 */
export function joinEditorParts(parts: EditorPart[]): { doc: RichTextDoc; simplified: boolean } {
  const content: RichTextBlock[] = [];
  let simplified = false;
  parts.forEach((p, i) => {
    if (p.kind === "kept") return void content.push(p.block);
    const part = restore(p.blocks ?? [], p.html, p.opened, i === parts.length - 1);
    content.push(...part.blocks);
    simplified ||= part.simplified;
  });
  return { doc: { type: "doc", content }, simplified };
}

/* ── Lines ────────────────────────────────────────────────────────────── */

/** The field is a list of lines; a list, quote or code block is a run of them. */
type LineKind = "paragraph" | "heading" | "codeBlock" | "blockquote" | "bulletList" | "orderedList";
type Line = {
  kind: LineKind;
  nodes: RichTextText[];
  /** Which block (of the list it was read from) the line is in. */
  block: number;
  /** Equal for lines that read the same, however the field wrote them. */
  key: string;
};

// Zero-width spaces are the field's own; a no-break space is how it writes repeated spaces.
const normalText = (s: string) => s.replace(/\u200B/g, "").replace(/\s/g, " ");
const textOf = (nodes: RichTextText[]) => normalText(nodes.map((n) => n.text).join("")).trim();

function keyOf(kind: LineKind, nodes: RichTextText[]): string {
  const runs: [text: string, marks: string][] = [];
  for (const n of nodes) {
    const text = normalText(n.text);
    const marks = n.marks?.length ? JSON.stringify(sortMarks(n.marks)) : "";
    const last = runs[runs.length - 1];
    if (last && last[1] === marks) last[0] += text;
    else if (text) runs.push([text, marks]);
  }
  if (runs.length) runs[runs.length - 1][0] = runs[runs.length - 1][0].trimEnd();
  return JSON.stringify([kind, runs]);
}

/** The lines of blocks read from the field, which hold nothing nested. */
function linesOf(blocks: RichTextBlock[]): Line[] {
  const paragraphs = (list: RichTextBlock[]) => list.map((b) => (b.type === "paragraph" ? ((b.content ?? []) as RichTextText[]) : []));
  return blocks.flatMap((b, block) => {
    if (b.type === "table") return [];
    let lines: RichTextText[][];
    if (b.type === "blockquote") lines = paragraphs(b.content);
    else if (b.type === "bulletList" || b.type === "orderedList") lines = b.content.flatMap((item) => paragraphs(item.content));
    else if (b.type === "codeBlock") {
      const code = (b.content ?? []).map((t) => t.text).join("");
      lines = code.split("\n").map((text) => (text ? [{ type: "text", text }] : []));
    } else lines = [(b.content ?? []) as RichTextText[]];
    return lines.map((nodes) => ({ kind: b.type as LineKind, nodes, block, key: keyOf(b.type as LineKind, nodes) }));
  });
}

const isBlank = (l: Line) => l.kind === "paragraph" && !textOf(l.nodes);

function trailingBlanks(lines: Line[]): number {
  let n = 0;
  while (n < lines.length && isBlank(lines[lines.length - 1 - n])) n++;
  return n;
}

/** The block a run of the field's lines makes. */
function blockOf(kind: LineKind, lines: RichTextText[][], was: RichTextBlock | undefined): RichTextBlock {
  const paragraph = (nodes: RichTextText[]): RichTextBlock => (nodes.length ? { type: "paragraph", content: nodes } : { type: "paragraph" });
  const items = () => lines.map((l): RichTextListItem => ({ type: "listItem", content: [paragraph(l)] }));
  switch (kind) {
    case "paragraph":
      return paragraph(lines[0]);
    case "heading":
      return { type: "heading", attrs: { level: 2 }, ...(lines[0].length ? { content: lines[0] } : {}) };
    case "blockquote":
      return { type: "blockquote", content: lines.map(paragraph) };
    case "bulletList":
      return { type: "bulletList", content: items() };
    case "orderedList":
      return { type: "orderedList", attrs: { start: (was?.type === "orderedList" && was.attrs?.start) || 1 }, content: items() };
    case "codeBlock": {
      const text = lines.map((l) => l.map((n) => n.text).join("")).join("\n");
      const attrs = { language: (was?.type === "codeBlock" && was.attrs?.language) || null };
      return text ? { type: "codeBlock", attrs, content: [{ type: "text", text }] } : { type: "codeBlock", attrs };
    }
  }
}

/** True when the field's form of a block loses more than a line break in a paragraph. */
function losesFormatting(b: RichTextBlock): boolean {
  switch (b.type) {
    case "heading":
      return !!b.content?.some((n) => n.type === "hardBreak" || n.marks?.length);
    case "bulletList":
    case "orderedList":
      return b.content.some(
        ({ content: [first, ...rest] }) => rest.length > 0 || first?.type !== "paragraph" || !!first.content?.some((n) => n.type === "hardBreak")
      );
    case "blockquote":
      return b.content.some((c) => c.type !== "paragraph");
    default:
      return false;
  }
}

/* ── Putting untouched blocks back ────────────────────────────────────── */

/** The original's lines as the field shows them; `block` is -1 for a line only the field has. */
function originalLines(blocks: RichTextBlock[], opened: string | undefined): Line[] {
  const converted = blocks.flatMap((b, block) => linesOf(editorHtmlToBlocks(docToEditorHtml([b]))).map((l) => ({ ...l, block })));
  const start = blocks.length ? converted : linesOf([{ type: "paragraph" }]).map((l) => ({ ...l, block: -1 }));
  if (opened === undefined) return start;

  // Take the field's own form of each line. It may add or drop empty lines, never words.
  const own = linesOf(editorHtmlToBlocks(opened));
  const out: Line[] = [];
  let i = 0;
  let j = 0;
  while (i < start.length || j < own.length) {
    if (i < start.length && j < own.length && textOf(start[i].nodes) === textOf(own[j].nodes)) out.push({ ...own[j++], block: start[i++].block });
    else if (i < start.length && isBlank(start[i])) i++;
    else if (j < own.length && isBlank(own[j])) out.push({ ...own[j++], block: -1 });
    else return start; // not the text we opened: something was typed already
  }
  return out;
}

/** For each of `now`'s lines, the line of `was` it still is, or -1 (longest common subsequence). */
function matchLines(was: Line[], now: Line[]): number[] {
  const match = now.map(() => -1);
  let start = 0;
  while (start < was.length && start < now.length && was[start].key === now[start].key) match[start] = start++;
  let wasEnd = was.length;
  let nowEnd = now.length;
  while (wasEnd > start && nowEnd > start && was[wasEnd - 1].key === now[nowEnd - 1].key) match[--nowEnd] = --wasEnd;

  // lengths[i][j]: the best match of was[start + i…] with now[start + j…].
  const rows = wasEnd - start;
  const cols = nowEnd - start;
  if (!rows || !cols) return match;
  const lengths = Array.from({ length: rows + 1 }, () => new Uint16Array(cols + 1));
  for (let i = rows - 1; i >= 0; i--) {
    for (let j = cols - 1; j >= 0; j--) {
      lengths[i][j] =
        was[start + i].key === now[start + j].key ? lengths[i + 1][j + 1] + 1 : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
    }
  }
  for (let i = 0, j = 0; i < rows && j < cols; ) {
    if (was[start + i].key === now[start + j].key) match[start + j++] = start + i++;
    else if (lengths[i + 1][j] >= lengths[i][j + 1]) i++;
    else j++;
  }
  return match;
}

/** The text part as blocks: the original ones where nothing changed, the field's own elsewhere. */
function restore(blocks: RichTextBlock[], html: string, opened: string | undefined, last: boolean): { blocks: RichTextBlock[]; simplified: boolean } {
  const was = originalLines(blocks, opened);
  let now = linesOf(editorHtmlToBlocks(html));
  // Extra empty lines at the very end are only where the caret rested; the post's own ones stay.
  if (last) now = now.slice(0, now.length - Math.max(0, trailingBlanks(now) - trailingBlanks(was)));
  const match = matchLines(was, now);
  if (was.length === now.length && match.every((w) => w >= 0)) return { blocks, simplified: false };

  // A block is untouched when all its lines are still there, together, and nothing was joined to it.
  const at = new Map(match.map((w, n) => [w, n]));
  const touched = new Set<number>();
  was.forEach((l, w) => {
    const n = at.get(w);
    const splits = w > 0 && was[w - 1].block === l.block && at.get(w - 1) !== (n ?? 0) - 1;
    if (n === undefined || splits) touched.add(l.block);
  });
  for (let n = 0; n + 1 < now.length; n++) {
    if (now[n].block < 0 || now[n].block !== now[n + 1].block) continue;
    const [a, b] = [match[n], match[n + 1]];
    if (a >= 0 && b === a + 1) continue; // was like this: one block, or two the field shows as one
    // An edited line next to an untouched block belongs to the block it was in, even if the field shows both as one.
    const replaces = (w: number, neighbour: number) => !!was[w] && !at.has(w) && was[w].kind === was[neighbour].kind && was[w].block !== was[neighbour].block;
    if (a >= 0 && !(b < 0 && replaces(a + 1, a))) touched.add(was[a].block);
    if (b >= 0 && !(a < 0 && replaces(b - 1, b))) touched.add(was[b].block);
  }

  /** `from`: the original block it is, or was made from. */
  const out: { block: RichTextBlock; from: number }[] = [];
  const claimed = new Set<number>();
  const remaining = new Set(match.filter((w) => w >= 0).map((w) => was[w].block));
  const rewritten = [...touched].filter((b) => !remaining.has(b)).sort((a, b) => a - b);
  let simplified = false;
  const sourceOf = (n: number) => (match[n] >= 0 ? was[match[n]].block : -1);
  const kept = (n: number) => match[n] >= 0 && !touched.has(sourceOf(n));
  for (let n = 0; n < now.length; ) {
    const from = sourceOf(n);
    if (kept(n)) {
      // A line only the field has (`-1`) isn't part of the post.
      if (from >= 0 && out[out.length - 1]?.from !== from) out.push({ block: blocks[from], from });
      n++;
      continue;
    }
    let end = n + 1;
    while (end < now.length && now[end].block >= 0 && now[end].block === now[n].block && !kept(end)) end++;
    // The changed block it comes from: by a line it still has, else the next one of its kind with no lines left.
    const { kind } = now[n];
    const candidates = [...Array(end - n).keys()].map((i) => sourceOf(n + i)).concat(rewritten);
    const source = candidates.find((s) => s >= 0 && !claimed.has(s) && blocks[s].type === kind);
    if (source !== undefined) {
      claimed.add(source);
      simplified ||= losesFormatting(blocks[source]);
    }
    out.push({ block: blockOf(kind, now.slice(n, end).map((l) => l.nodes), source === undefined ? undefined : blocks[source]), from: source ?? -1 });
    n = end;
  }

  // Empty lines the field didn't show go back next to the block they were beside.
  const shown = new Set(was.map((l) => l.block));
  blocks.forEach((block, from) => {
    if (shown.has(from)) return;
    const before = from > 0 ? out.map((o) => o.from).lastIndexOf(from - 1) : -1;
    const next = was.find((l) => l.block > from)?.block;
    const after = next === undefined ? -1 : out.findIndex((o) => o.from === next);
    if (before >= 0) out.splice(before + 1, 0, { block, from });
    else if (after >= 0) out.splice(after, 0, { block, from });
  });
  return { blocks: out.map((o) => o.block), simplified };
}
