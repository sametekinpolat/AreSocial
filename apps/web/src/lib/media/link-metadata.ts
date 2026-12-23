import { Parser } from "htmlparser2";

/**
 * Reads OpenGraph / Twitter card / <title> metadata from a page's HTML for
 * link previews (#104). Pure: a streaming parser reads the page once, up to
 * the end of its <head>, so the work grows with the page's size whatever it
 * contains (#403). No scripts run and no DOM is built.
 *
 * Text is cleaned (control and bidi-override characters removed, whitespace
 * collapsed, lengths capped) because it is shown to other users. React
 * escapes it on render; this only keeps it tidy and stops right-to-left
 * tricks that disguise a title. The parser has already decoded entities, so
 * nothing here may decode them again.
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

/**
 * Open elements the parser may track at once (browsers cap nesting around
 * here too). A tag can cost up to this many steps, so the cap keeps the
 * total bounded by the page's size.
 */
const MAX_OPEN_ELEMENTS = 512;

/** <meta> names a preview uses, in order of preference. */
const META = {
  title: ["og:title", "twitter:title"],
  description: ["og:description", "twitter:description", "description"],
  siteName: ["og:site_name", "application-name"],
  /** The next group is tried when a group's URL isn't usable. */
  image: [["og:image:secure_url"], ["og:image", "og:image:url"], ["twitter:image", "twitter:image:src"]],
} as const;
const META_NAMES: ReadonlySet<string> = new Set([...META.title, ...META.description, ...META.siteName, ...META.image.flat()]);

/** Single-line, without control/bidi characters, capped; `null` when empty. */
export function cleanText(raw: string | undefined | null, max: number): string | null {
  if (!raw) return null;
  const text = raw
    .replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩﻿]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return null;
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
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
    const url = new URL(value.trim(), base);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** The first value of each <meta> a preview uses, and the first <title>. */
function readHead(html: string, xhtml: boolean) {
  const meta = new Map<string, string>();
  let title: string | undefined;
  let openTitle: string | null = null;
  let openElements = 0;

  const parser = new Parser(
    {
      onopentagname(name) {
        if (name === "body" || ++openElements > MAX_OPEN_ELEMENTS) return parser.pause();
        if (name === "title" && title === undefined) openTitle = "";
      },
      onopentag(name, attributes) {
        if (name !== "meta") return;
        const key = (attributes.property || attributes.name || "").toLowerCase();
        if (META_NAMES.has(key) && attributes.content !== undefined && !meta.has(key)) meta.set(key, attributes.content);
      },
      ontext(text) {
        if (openTitle !== null) openTitle += text;
      },
      onclosetag(name, implied) {
        openElements--;
        if (name === "head") return parser.pause();
        if (name === "title" && openTitle !== null) {
          if (!implied) title = openTitle;
          openTitle = null;
        }
      },
    },
    { recognizeSelfClosing: xhtml }
  );
  // Once paused it reads nothing more; what was found so far is the result.
  parser.end(html);
  return { meta, title };
}

/** `xhtml`: the page was served as XHTML, where `<script />` closes itself. */
export function parseLinkMetadata(html: string, pageUrl: string, { xhtml = false } = {}): LinkMetadata {
  const { meta, title } = readHead(html.slice(0, LINK_HTML_MAX_BYTES), xhtml);
  const first = (keys: readonly string[]) => keys.map((k) => meta.get(k)).find((v) => v && v.trim());

  return {
    title: cleanText(first(META.title) ?? title, LINK_TEXT_LIMITS.title),
    description: cleanText(first(META.description), LINK_TEXT_LIMITS.description),
    siteName: cleanText(first(META.siteName), LINK_TEXT_LIMITS.siteName),
    imageUrl: META.image.reduce<string | null>((found, keys) => found ?? absoluteHttpUrl(first(keys), pageUrl), null),
  };
}
