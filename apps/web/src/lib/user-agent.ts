/**
 * Names a browser for Settings → Devices and the new sign-in email (#266):
 * "Chrome on Windows". A few rules for the browsers people actually use;
 * anything else is "Unknown browser". Not a security check: the header is
 * whatever the client sent.
 */

export type BrowserInfo = { browser: string | null; os: string | null };

// Order matters: Edge, Opera and Samsung Internet also say "Chrome", and
// Chrome also says "Safari".
const BROWSERS: [RegExp, string][] = [
  [/\bEdg(?:e|A|iOS)?\//, "Edge"],
  [/\bOPR\/|\bOpera\b/, "Opera"],
  [/\bSamsungBrowser\//, "Samsung Internet"],
  [/\bFirefox\/|\bFxiOS\//, "Firefox"],
  [/\bChrome\/|\bCriOS\//, "Chrome"],
  [/\bVersion\/[\d.]+.*\bSafari\//, "Safari"],
];

const SYSTEMS: [RegExp, string][] = [
  [/\b(?:iPhone|iPad|iPod)\b/, "iOS"],
  [/\bAndroid\b/, "Android"],
  [/\bCrOS\b/, "ChromeOS"],
  [/\bWindows\b/, "Windows"],
  [/\bMac OS X\b|\bMacintosh\b/, "macOS"],
  [/\bLinux\b/, "Linux"],
];

const first = (rules: [RegExp, string][], ua: string) => rules.find(([pattern]) => pattern.test(ua))?.[1] ?? null;

export function parseUserAgent(ua: string | null | undefined): BrowserInfo {
  if (!ua) return { browser: null, os: null };
  return { browser: first(BROWSERS, ua), os: first(SYSTEMS, ua) };
}

/** "Chrome on Windows", "Safari", "Browser on Linux", or "Unknown browser". */
export function browserLabel(ua: string | null | undefined): string {
  const { browser, os } = parseUserAgent(ua);
  if (browser && os) return `${browser} on ${os}`;
  if (browser) return browser;
  if (os) return `Browser on ${os}`;
  return "Unknown browser";
}

/** Stored user agents are capped: the header can be any length. */
export const MAX_USER_AGENT_LENGTH = 512;

export function storedUserAgent(ua: string | null | undefined): string | null {
  return ua ? ua.slice(0, MAX_USER_AGENT_LENGTH) : null;
}
