/**
 * What counts as a web address in typed text, and where it ends (#496).
 * Messages, posts, comments and both editors follow these rules.
 *
 * Turkish joins endings to a name with an apostrophe: "https://arel.edu.tr'ye".
 * The ending is not part of the address.
 */

const HOST = /^(?:https?:\/\/)?[^/?#'‘’]+/i;
const APOSTROPHE = /['‘’]/;
/**
 * A Turkish ending at the very end of a path: 'da, 'den, 'deki, 'ye, 'nin,
 * 'yle. Short on purpose: endings that start with a vowel ('a, 'un) would also
 * cut real pages such as /wiki/L'un. Not after "=", where it is a quoted value.
 */
const PATH_ENDING = /[^\s=&'‘’](['‘’](?:[dt][ea](?:n|ki)?|n[ıiİuü]n|[yn][eaıiİuü]|yl[ea]))[.,;:!?)\]}"'‘’]*$/i;

/** Where the address at the start of `url` ends, without a Turkish ending after it. */
export function addressEnd(url: string): number {
  if (!APOSTROPHE.test(url)) return url.length;
  const host = HOST.exec(url)?.[0].length;
  if (!host) return url.length;
  // No host or port has an apostrophe, so whatever follows one isn't the address.
  if (APOSTROPHE.test(url.charAt(host))) return host;
  const ending = PATH_ENDING.exec(url.slice(host));
  return ending ? host + ending.index + 1 : url.length;
}

const ADDRESS_START = /https?:\/\/|www\./i;
const OPENING = /^[("'‘’“”[{<]+/;

/**
 * The text with every ending after an address blanked out, at the same length:
 * positions found in it are right for the original too.
 */
export function blankEndings(text: string): string {
  if (!APOSTROPHE.test(text)) return text;
  return text.replace(/\S+/g, (word) => {
    if (!word.includes(".")) return word;
    const known = word.search(ADDRESS_START);
    const start = known >= 0 ? known : (OPENING.exec(word)?.[0].length ?? 0);
    const end = start + addressEnd(word.slice(start));
    return word.slice(0, end) + " ".repeat(word.length - end);
  });
}

const EXPLICIT = /^(?:https?:\/\/|www\.)/i;
/** Endings that are rarely file names or a missing space after a full stop ("main.py", "iyi.de"). */
const COMMON_DOMAIN = /\.(?:com|org|net|edu|gov|io|dev|app|tr)$/i;
/** A name with a letter ending, so no IP address or "localhost". */
const DOMAIN = /\.[^\d.]+$/;

/** Whether an address found in text becomes a link by itself. */
export function isLinkable(address: string): boolean {
  if (EXPLICIT.test(address)) return true;
  const host = address.split(/[/?#:]/, 1)[0]!;
  return address.includes("/") ? DOMAIN.test(host) : COMMON_DOMAIN.test(host);
}

/**
 * Whole words the app's editor links while they are typed. Stricter than the
 * rules above, because the native field links the word as it is: a word with an
 * apostrophe or punctuation at its end waits until the post is saved.
 */
export const LIVE_LINK = /^(?:https?:\/\/[^\s'‘’./]+|www)\.[^\s'‘’]*[^\s'‘’.,;:!?)\]}]$/i;
