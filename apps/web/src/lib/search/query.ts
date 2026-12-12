import { SEARCH_LIMITS } from "@aresocial/shared/validations/search";

/**
 * Turning typed text into safe search terms (#123). Nothing typed ever
 * reaches `to_tsquery` or a LIKE pattern as-is: words are cut out of the
 * text first, so search operators and wildcards are just ignored.
 *
 * Accents and case are handled by the database (`search_normalize` and the
 * `aresocial_search` configuration), the same way for the index and the query.
 */

/** Letters (any script), combining marks and digits. Everything else separates words. */
const WORD = /[\p{L}\p{M}\p{N}]+/gu;

/** The distinct words of a query, in order, at most `SEARCH_LIMITS.termsMax`. */
export function searchTerms(query: string): string[] {
  const seen = new Set<string>();
  // Case is left alone: JavaScript lowercases "İ" to "i" plus a combining dot,
  // while the database removes accents first and gets a plain "i".
  for (const match of query.normalize("NFC").matchAll(WORD)) {
    seen.add(match[0]);
    if (seen.size >= SEARCH_LIMITS.termsMax) break;
  }
  return [...seen];
}

/** Every word must match, each one whole or by its beginning: `öğren:* & kulüp:*`. */
export function toPrefixTsQuery(terms: string[]): string {
  return terms.map((t) => `${t}:*`).join(" & ");
}

/** Escapes LIKE wildcards so a term only matches itself. */
export function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/**
 * Markers `ts_headline` puts around matches. Private-use characters can't be
 * confused with HTML, and the result is rendered as text, never as markup.
 */
export const HIGHLIGHT_START = "";
export const HIGHLIGHT_END = "";

export type HighlightSegment = { text: string; match: boolean };

/** Splits a `ts_headline` result into plain and matched pieces. */
export function parseHighlight(marked: string): HighlightSegment[] {
  const segments: HighlightSegment[] = [];
  let rest = marked;
  while (rest.length) {
    const start = rest.indexOf(HIGHLIGHT_START);
    if (start === -1) {
      segments.push({ text: rest, match: false });
      break;
    }
    if (start > 0) segments.push({ text: rest.slice(0, start), match: false });
    const end = rest.indexOf(HIGHLIGHT_END, start + 1);
    const stop = end === -1 ? rest.length : end;
    const text = rest.slice(start + 1, stop);
    if (text) segments.push({ text, match: true });
    rest = end === -1 ? "" : rest.slice(end + 1);
  }
  return segments;
}
