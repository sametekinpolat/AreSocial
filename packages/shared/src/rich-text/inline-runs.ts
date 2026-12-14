import type { RichTextInline, RichTextMark } from "./schema";

/**
 * Splits a block's inline nodes into the runs the web and app renderers
 * draw (#174).
 *
 * Marks are sorted inside out (a link is always outermost), like both
 * renderers wrap them. Neighbouring text that is all spoiler, under the same
 * link or none, becomes one spoiler run, so "**bold** then plain" reveals and
 * hides as one spoiler instead of two. A line break between two such pieces
 * stays inside the run.
 */

type LinkMark = Extract<RichTextMark, { type: "link" }>;

export type InlinePart = { type: "text"; text: string; marks: RichTextMark[] } | { type: "hardBreak" };

export type InlineRun =
  | InlinePart
  /** `parts` carry every mark but spoiler and link; `link` wraps the spoiler. */
  | { type: "spoiler"; link: LinkMark | null; parts: InlinePart[] };

// Inside out: code is innermost, a link outermost.
export const MARK_ORDER: RichTextMark["type"][] = ["code", "superscript", "strike", "italic", "bold", "spoiler", "link"];

export function sortMarks(marks: RichTextMark[] = []): RichTextMark[] {
  return [...marks].sort((a, b) => MARK_ORDER.indexOf(a.type) - MARK_ORDER.indexOf(b.type));
}

/** The link a spoiler piece sits under: undefined if it isn't a spoiler. */
function spoilerLink(node: RichTextInline | undefined): LinkMark | null | undefined {
  if (node?.type !== "text" || !node.marks?.some((m) => m.type === "spoiler")) return undefined;
  return node.marks.find((m): m is LinkMark => m.type === "link") ?? null;
}

const sameLink = (a: LinkMark | null, b: LinkMark | null) => a?.attrs.href === b?.attrs.href;

export function inlineRuns(nodes: RichTextInline[] = []): InlineRun[] {
  const runs: InlineRun[] = [];
  let open: Extract<InlineRun, { type: "spoiler" }> | null = null;

  nodes.forEach((node, i) => {
    if (node.type === "hardBreak") {
      const next = spoilerLink(nodes[i + 1]);
      if (open && next !== undefined && sameLink(open.link, next)) {
        open.parts.push({ type: "hardBreak" });
        return;
      }
      open = null;
      runs.push({ type: "hardBreak" });
      return;
    }

    const link = spoilerLink(node);
    if (link === undefined) {
      open = null;
      runs.push({ type: "text", text: node.text, marks: sortMarks(node.marks) });
      return;
    }

    const part: InlinePart = {
      type: "text",
      text: node.text,
      marks: sortMarks(node.marks).filter((m) => m.type !== "spoiler" && m.type !== "link"),
    };
    if (open && sameLink(open.link, link)) {
      open.parts.push(part);
    } else {
      open = { type: "spoiler", link, parts: [part] };
      runs.push(open);
    }
  });

  return runs;
}
