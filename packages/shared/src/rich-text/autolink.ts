import { find } from "linkifyjs";
import { addressEnd, blankEndings, isLinkable } from "../link-rules";
import { RICH_TEXT_LIMITS, isSafeHref, type RichTextDoc, type RichTextInline, type RichTextNode } from "./schema";

/**
 * Turns bare web addresses in a post body into links (#148).
 *
 * The editor's own autolink only fires once a space follows the address, so a
 * URL typed at the very end of a paragraph, pasted text and posts written
 * before autolink existed all stay plain. This pass runs on the stored
 * document instead, with the same tokenizer the editor uses (linkifyjs), so
 * both agree on what counts as a link; `link-rules` leaves out file names and
 * Turkish endings (#496). Code, links with their own text and anything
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
  if (node.type !== "text" || node.marks?.some((m) => m.type === "code")) return [node];
  if (node.marks?.some((m) => m.type === "link")) return shorten(node);

  const links = find(blankEndings(node.text), "url", { defaultProtocol: "https" }).filter(
    (l) => isLinkable(l.value) && l.href.length <= RICH_TEXT_LIMITS.maxLinkLength && isSafeHref(l.href)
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

/**
 * A link that shows its own address was made automatically, by an older version
 * or an older app: a Turkish ending comes out of it (#496).
 */
function shorten(node: Extract<RichTextInline, { type: "text" }>): RichTextInline[] {
  const { text, marks = [] } = node;
  const end = addressEnd(text);
  if (end === text.length || /\s/.test(text)) return [node];

  const address = text.slice(0, end);
  const href = marks.find((m) => m.type === "link")!.attrs.href;
  const shorter = href.slice(0, href.length - (text.length - end));
  if ((href !== text && href !== `https://${text}`) || !isSafeHref(shorter)) return [node];

  const rest = marks.filter((m) => m.type !== "link");
  return [
    { ...node, text: address, marks: marks.map((m) => (m.type === "link" ? { ...m, attrs: { ...m.attrs, href: shorter } } : m)) },
    { type: "text", text: text.slice(end), ...(rest.length ? { marks: rest } : {}) },
  ];
}
