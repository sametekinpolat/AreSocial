/**
 * Reads OpenGraph / Twitter card / <title> metadata from a page's HTML for
 * link previews (#104). Pure and regex-based on purpose: only the <head>
 * matters, no scripts run, and nothing here needs a DOM.
 *
 * Text is cleaned (entities decoded, control and bidi-override characters
 * removed, whitespace collapsed, lengths capped) because it is shown to
 * other users. React escapes it on render; this only keeps it tidy and
 * stops right-to-left tricks that disguise a title.
 */

export const LINK_TEXT_LIMITS = { title: 200, description: 300, siteName: 80 } as const;

export type LinkMetadata = {
  title: string | null;
  description: string | null;
  siteName: string | null;
  /** Absolute http(s) URL of the preview image, if the page names one. */
  imageUrl: string | null;
};

/** Bytes of HTML worth reading: metadata lives in <head>. */
export const LINK_HTML_MAX_BYTES = 512 * 1024;

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
    }
    return NAMED[code.toLowerCase()] ?? match;
  });
}

/** Decoded, single-line, without control/bidi characters, capped; `null` when empty. */
export function cleanText(raw: string | undefined | null, max: number): string | null {
  if (!raw) return null;
  const text = decodeEntities(raw)
    .replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩﻿]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return null;
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

const ATTR = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;

function attributes(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of tag.matchAll(ATTR)) out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
  return out;
}

/** Charset from <meta charset> or http-equiv in the first bytes, if any. */
export function sniffCharset(head: string): string | null {
  const m =
    /<meta[^>]+charset\s*=\s*["']?\s*([-\w]+)/i.exec(head) ?? /<meta[^>]+content\s*=\s*["'][^"']*charset=([-\w]+)/i.exec(head);
  return m ? m[1].toLowerCase() : null;
}

/** Decodes page bytes using the header charset, then <meta charset>, then UTF-8. */
export function decodeHtml(body: Buffer, headerCharset: string | null): string {
  const tryDecode = (label: string | null) => {
    if (!label) return null;
    try {
      return new TextDecoder(label).decode(body);
    } catch {
      return null;
    }
  };
  return (
    tryDecode(headerCharset) ??
    tryDecode(sniffCharset(body.subarray(0, 2048).toString("latin1"))) ??
    new TextDecoder("utf-8").decode(body)
  );
}

function absoluteHttpUrl(value: string | undefined, base: string): string | null {
  if (!value) return null;
  try {
    const url = new URL(decodeEntities(value.trim()), base);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function parseLinkMetadata(html: string, pageUrl: string): LinkMetadata {
  // Only the head; a huge body can't slow the regexes down.
  const end = html.search(/<\/head\s*>|<body[\s>]/i);
  const head = (end === -1 ? html : html.slice(0, end)).slice(0, LINK_HTML_MAX_BYTES).replace(/<!--[\s\S]*?-->/g, "");

  const meta = new Map<string, string>();
  for (const m of head.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attributes(m[0]);
    const key = (a.property || a.name || "").toLowerCase();
    if (key && a.content !== undefined && !meta.has(key)) meta.set(key, a.content);
  }
  const first = (...keys: string[]) => keys.map((k) => meta.get(k)).find((v) => v && v.trim());
  const titleTag = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1];

  return {
    title: cleanText(first("og:title", "twitter:title") ?? titleTag, LINK_TEXT_LIMITS.title),
    description: cleanText(first("og:description", "twitter:description", "description"), LINK_TEXT_LIMITS.description),
    siteName: cleanText(first("og:site_name", "application-name"), LINK_TEXT_LIMITS.siteName),
    imageUrl:
      absoluteHttpUrl(first("og:image:secure_url"), pageUrl) ??
      absoluteHttpUrl(first("og:image", "og:image:url"), pageUrl) ??
      absoluteHttpUrl(first("twitter:image", "twitter:image:src"), pageUrl),
  };
}
