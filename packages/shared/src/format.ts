/**
 * Display formatting shared by the web and the app: relative dates, counts,
 * names and post links, so both say the same thing (#173).
 */

/**
 * Day first, 24-hour, in English (#493). The one place to change the language
 * of dates (#60); lint rejects date formatters in the apps.
 */
export const DATE_LOCALE = "en-GB";
/** `h23` so that midnight is "00:05", never "24:05". */
export const CLOCK = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" } as const;

// These name no time zone, so they follow the viewer's. Event times and
// deadlines are the same moment for everyone: see `event-time.ts`.
const SHORT_DATE = new Intl.DateTimeFormat(DATE_LOCALE, { day: "numeric", month: "short", year: "numeric" });
const LONG_DATE = new Intl.DateTimeFormat(DATE_LOCALE, { day: "numeric", month: "long", year: "numeric" });
const WEEKDAY_DATE = new Intl.DateTimeFormat(DATE_LOCALE, { weekday: "long", day: "numeric", month: "long" });
const MONTH_YEAR = new Intl.DateTimeFormat(DATE_LOCALE, { month: "long", year: "numeric" });
const TIME = new Intl.DateTimeFormat(DATE_LOCALE, CLOCK);
const FULL_DATE = new Intl.DateTimeFormat(DATE_LOCALE, { day: "numeric", month: "short", year: "numeric", ...CLOCK });

/** "now", "5m", "3h", "2d", or "12 Mar 2026" — compact, mobile friendly. */
export function formatRelativeDate(input: string | Date, { suffix = true } = {}) {
  const date = typeof input === "string" ? new Date(input) : input;
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60_000);
  const tail = suffix ? " ago" : "";

  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m${tail}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h${tail}`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d${tail}`;
  return SHORT_DATE.format(date);
}

/**
 * Formats a karma number for display.
 * 999 → "999"  |  1250 → "1.2k"  |  15400 → "15.4k"  |  1500000 → "1.5m"
 */
export function formatKarma(n: number): string {
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  if (abs < 1_000) return String(n);
  if (abs < 1_000_000) return `${sign}${Math.floor(abs / 100) / 10}k`;
  return `${sign}${Math.floor(abs / 100_000) / 10}m`;
}

/** 999 → "999", 1250 → "1.2k" */
export function formatCount(n: number) {
  const abs = Math.abs(n);
  if (abs < 1000) return String(n);
  if (abs < 1_000_000) return `${(n / 1000).toFixed(abs < 10_000 ? 1 : 0).replace(/\.0$/, "")}k`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}m`;
}

/** A count that may have stopped early: "200+" when there are more (#389), "200" otherwise. */
export function formatTotal(n: number, more = false) {
  return `${formatCount(n)}${more ? "+" : ""}`;
}

export function initialsFrom(name: string | null | undefined) {
  const clean = (name ?? "").replace(/^[@cu]\//, "").trim();
  if (!clean) return "?";
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : clean.slice(0, 2);
  return letters.toUpperCase();
}

/** "9 Dec 2026" */
export function formatShortDate(input: string | Date) {
  return SHORT_DATE.format(new Date(input));
}

/** "December 2026" */
export function formatMonthYear(input: string | Date) {
  return MONTH_YEAR.format(new Date(input));
}

/** "9 December 2026" */
export function formatLongDate(input: string | Date) {
  return LONG_DATE.format(new Date(input));
}

/** "Wednesday 9 December" */
export function formatWeekdayDate(input: string | Date) {
  return WEEKDAY_DATE.format(new Date(input));
}

/** "18:05" */
export function formatTime(input: string | Date) {
  return TIME.format(new Date(input));
}

/** "9 Dec 2026, 18:05" */
export function formatFullDate(input: string | Date) {
  return FULL_DATE.format(new Date(input));
}

/**
 * Best label for a user: username, then display name, then a stable
 * placeholder built from the account id (`user_3f9a2c`), then `fallback`.
 * Never derived from the email address, which is private (#161).
 *
 * Only a username is a handle: show "u/" and link to the profile only when
 * the user has one (see `handleLabel`).
 */
export function displayName(
  user: { id?: string | null; username?: string | null; name?: string | null } | null | undefined,
  fallback = "unknown"
) {
  return user?.username || user?.name || placeholderName(user?.id) || fallback;
}

/** `user_` plus the first 6 characters of the id; `null` without an id. */
export function placeholderName(id: string | null | undefined) {
  const prefix = id?.replace(/-/g, "").slice(0, 6);
  return prefix ? `user_${prefix}` : null;
}

/** "u/ada" for a username; the label as is otherwise (a display name or nickname). */
export function handleLabel(label: string, username: string | null | undefined) {
  return username ? `u/${username}` : label;
}

const AGE_BUCKETS = [
  { label: "Last 24 hours", maxHours: 24 },
  { label: "This week", maxHours: 24 * 7 },
  { label: "This month", maxHours: 24 * 30 },
] as const;

/**
 * Groups items into "Last 24 hours" / "This week" / "This month" / "Earlier".
 * Uses elapsed time, not calendar days, so server and browser agree whatever
 * their time zones. Keeps input order inside each group.
 */
export function groupByAge<T>(items: T[], dateOf: (item: T) => string | Date, now = Date.now()) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const d = dateOf(item);
    const hours = (now - (typeof d === "string" ? new Date(d) : d).getTime()) / 3_600_000;
    const label = AGE_BUCKETS.find((b) => hours < b.maxHours)?.label ?? "Earlier";
    groups.set(label, [...(groups.get(label) ?? []), item]);
  }
  return [...groups].map(([label, list]) => ({ label, items: list }));
}

/** Letters that don't come apart into a plain letter and an accent. */
const PLAIN_LETTERS: Record<string, string> = { ı: "i", ø: "o", Ø: "O", ł: "l", Ł: "L", đ: "d", Đ: "D", ß: "ss", æ: "ae", Æ: "AE", œ: "oe", Œ: "OE" };

/**
 * Letters without their accents, for addresses and names: "Çığ" → "Cig" (#494).
 * Keeps case, signs and other scripts; callers filter those afterwards. NFD, not
 * NFKD, which would also turn signs into letters: "Nike™" → "NikeTM".
 */
export function toPlainLetters(text: string): string {
  return text
    .replace(/[ıøØłŁđĐßæÆœŒ]/g, (letter) => PLAIN_LETTERS[letter]!)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** A URL-safe slug for post links: "Hello, world!" → "hello_world", "Çığ" → "cig". */
export function slugify(text: string): string {
  const slug = toPlainLetters(text)
    .toLowerCase()
    .trim()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, "_");
  // Cut by hand: /_+$/ slows down sharply on long runs of "_" inside the text.
  let [start, end] = [0, slug.length];
  while (slug[start] === "_") start++;
  while (end > start && slug[end - 1] === "_") end--;
  return slug.slice(start, end) || "post";
}

/** Canonical URL of a post: /communities/[name]/comments/[id]/[slug]. */
export function postPath(communityName: string, postId: string, title: string): string {
  return `/communities/${communityName}/comments/${postId}/${slugify(title)}`;
}

/** Link to a comment: its post's page, which puts the comment's conversation first (#419). */
export function commentPath(communityName: string, postId: string, title: string, commentId: string): string {
  return `${postPath(communityName, postId, title)}?comment=${commentId}`;
}

/** Whether a path is `href` or a page below it: `/communities/math/moderation` is within `/communities/math`, `/communities/math_club` isn't (#485). */
export function isPathWithin(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Which build is running, e.g. "0.4.0 (812 · abc1234)": version, build number, short commit (#249). */
export function formatBuildLabel(info: { version: string; build: string | number; commit: string }): string {
  return `${info.version} (${info.build} · ${info.commit})`;
}
