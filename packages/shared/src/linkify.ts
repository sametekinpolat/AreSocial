import { addressEnd } from "./link-rules";

/**
 * Splits plain text into text and links, for direct messages (#340, #341):
 * links are clickable, nothing else is formatted. Only http(s) and bare
 * `www.` addresses count; trailing punctuation and Turkish endings (#496)
 * stay out of the link.
 */
export type TextPart = { kind: "text"; text: string } | { kind: "link"; text: string; href: string };

const LINK = /\b(?:https?:\/\/|www\.)[^\s<>"]+/gi;
const SCHEME = /^(https?):\/\//i;
/** Punctuation that ends a sentence rather than the link. Stripped with a loop: a regex here backtracks. */
const TRAILING = new Set([".", ",", ";", ":", "!", "?", "'", '"', ")", "]", "}"]);

/** The link without trailing punctuation, keeping a ")" whose "(" is inside the link. */
function trimTrailing(url: string): string {
  let end = url.length;
  while (end > 0 && TRAILING.has(url[end - 1]!)) end -= 1;
  if (url[end] === ")" && url.slice(0, end).includes("(")) end += 1;
  return url.slice(0, end);
}

/**
 * The href, always starting with a fixed "https://" or "http://" written
 * here, never the typed scheme: no other scheme (javascript:, data:) can
 * get through, whatever the text holds.
 */
function toHref(url: string): string {
  const scheme = SCHEME.exec(url);
  const rest = scheme ? url.slice(scheme[0].length) : url;
  return (scheme?.[1]?.toLowerCase() === "http" ? "http://" : "https://") + rest;
}

export function linkify(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    const url = trimTrailing(match[0].slice(0, addressEnd(match[0])));
    const start = match.index ?? 0;
    if (start > last) parts.push({ kind: "text", text: text.slice(last, start) });
    parts.push({ kind: "link", text: url, href: toHref(url) });
    last = start + url.length;
  }
  if (last < text.length) parts.push({ kind: "text", text: text.slice(last) });
  return parts;
}
