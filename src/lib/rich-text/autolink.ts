import { find } from "linkifyjs";
import { RICH_TEXT_LIMITS, isSafeHref, type RichTextDoc, type RichTextInline, type RichTextNode } from "./schema";

/**
 * Turns bare web addresses in a post body into links (#148).
 *
 * The editor's own autolink only fires once a space follows the address, so a
 * URL typed at the very end of a paragraph, pasted text and posts written
 * before autolink existed all stay plain. This pass runs on the stored
 * document instead, with the same tokenizer the editor uses (linkifyjs), so
 * both agree on what counts as a link. Code, existing links and anything
 * `isSafeHref` refuses are left alone. Pure: returns a new document.
 */
export function autolinkDoc(doc: RichTextDoc): RichTextDoc {
  return visit(doc) as RichTextDoc;
}

function visit(node: RichTextNode): RichTextNode {
  if (node.type === "codeBlock" || !("content" in node) || !Array.isArray(node.content)) return node;
  const content = node.content as RichTextNode[];
  const inlineParent = content.some((c) => c.type === "text" || c.type === "hardBreak");
  const next = inlineParent ? (content as RichTextInline[]).flatMap(linkify) : content.map(visit);
  return { ...node, content: next } as RichTextNode;
}

function linkify(node: RichTextInline): RichTextInline[] {
  if (node.type !== "text" || node.marks?.some((m) => m.type === "link" || m.type === "code")) return [node];

  const links = find(node.text, "url", { defaultProtocol: "https" }).filter(
    (l) => l.href.length <= RICH_TEXT_LIMITS.maxLinkLength && isSafeHref(l.href)
  );
  if (!links.length) return [node];

  const out: RichTextInline[] = [];
  const piece = (text: string, link?: string) => {
    if (!text) return;
    const marks = [...(node.marks ?? []), ...(link ? [{ type: "link" as const, attrs: { href: link } }] : [])];
    out.push(marks.length ? { type: "text", text, marks } : { type: "text", text });
  };
  let at = 0;
  for (const l of links) {
    piece(node.text.slice(at, l.start));
    piece(node.text.slice(l.start, l.end), l.href);
    at = l.end;
  }
  piece(node.text.slice(at));
  return out;
}
