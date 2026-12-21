/**
 * Splits plain text into text and links, for direct messages (#340, #341):
 * links are clickable, nothing else is formatted. Only http(s) and bare
 * `www.` addresses count; trailing punctuation stays out of the link.
 */
export type TextPart = { kind: "text"; text: string } | { kind: "link"; text: string; href: string };

const LINK = /\b(?:https?:\/\/|www\.)[^\s<>"]+/gi;
const TRAILING = /[.,;:!?'")\]}]+$/;

export function linkify(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    let url = match[0];
    const trailing = url.match(TRAILING)?.[0] ?? "";
    // Keep a closing bracket that has its opening one inside the link.
    const keep = trailing.startsWith(")") && url.includes("(") ? 1 : 0;
    url = url.slice(0, url.length - trailing.length + keep);
    const start = match.index ?? 0;
    if (start > last) parts.push({ kind: "text", text: text.slice(last, start) });
    parts.push({ kind: "link", text: url, href: /^https?:\/\//i.test(url) ? url : `https://${url}` });
    last = start + url.length;
  }
  if (last < text.length) parts.push({ kind: "text", text: text.slice(last) });
  return parts;
}
