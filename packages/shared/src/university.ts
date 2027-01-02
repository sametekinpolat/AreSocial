import type { AppBuilds } from "./app-builds";
import type { SignInProvider } from "./api";
import { isStaffEmail, parseStaffDomains } from "./badges";
import type { UploadSwitches } from "./upload-switches";

/**
 * University-only membership (#274): which addresses can sign up. The
 * domains come from the server (`GET /api/v1/config`), so web and mobile
 * never list them twice. Every check here is repeated by the server.
 */

/** The allowed domains when UNIVERSITY_EMAIL_DOMAINS is unset. */
export const DEFAULT_UNIVERSITY_DOMAINS = ["istanbularel.edu.tr", "arel.edu.tr"] as const;

/** The university's address domains, which sign-up and the email fields need. */
export type UniversityConfig = {
  /** Sign-up and membership addresses must be on one of these (exact match). */
  universityEmailDomains: string[];
  /** The subset that counts as staff (#138). */
  staffEmailDomains: string[];
};

/** `GET /api/v1/config`: public settings the app's screens need. */
export type AppConfig = UniversityConfig & {
  /** Which uploads are on right now (#331). */
  uploads: UploadSwitches;
  /** Where people who can't get in can write to (#350), from SUPPORT_EMAIL; null when there is none. */
  supportEmail?: string | null;
  /** Which app builds work and where to get the newest (#432). Missing: no check. */
  builds?: AppBuilds;
  /** What the website's sign-in page offers besides a password (#165). The app can't use them yet. */
  signInProviders?: SignInProvider[];
};

/** Parses a comma-separated domain list: lower-cased, no `@`, no blanks. */
export const parseDomains = parseStaffDomains;

/** Whether `email` is on one of `domains`. Exact match: `x@sub.uni.edu` is not on `uni.edu`. */
export function isUniversityEmail(email: string, domains: readonly string[]): boolean {
  return isStaffEmail(email, domains);
}

/** "@istanbularel.edu.tr or @arel.edu.tr" */
export function domainList(domains: readonly string[]): string {
  const at = domains.map((d) => `@${d}`);
  return at.length <= 1 ? (at[0] ?? "") : `${at.slice(0, -1).join(", ")} or ${at.at(-1)}`;
}

/** The sign-up refusal and the form's warning name the allowed domains. */
export function universityEmailMessage(domains: readonly string[]): string {
  return `Use your university email (${domainList(domains)}).`;
}

/** Shown on the sign-up form for any other address; the server decides on submit. */
export const NOT_UNIVERSITY_WARNING = "Not a university email. Only invited addresses can sign up with it.";
export const STAFF_ADDRESS_NOTE = "Staff address: you can verify your staff title later.";

function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length];
}

/**
 * A corrected address for a near-miss, or null: a missing `@`
 * (`aliistanbularel.edu.tr`), a wrong ending (`arel.edu.com`) or a typo
 * within two letters (`istanbularel.edu.rt`). Never for an allowed address.
 */
export function suggestUniversityDomain(email: string, domains: readonly string[]): string | null {
  const address = email.trim().toLowerCase();
  if (!address || isUniversityEmail(address, domains)) return null;
  const at = address.lastIndexOf("@");
  if (at < 0) {
    // Longest first, so "...istanbularel.edu.tr" isn't read as "...istanbul" + "arel.edu.tr".
    for (const domain of [...domains].sort((a, b) => b.length - a.length)) {
      if (address.endsWith(domain) && address.length > domain.length) return `${address.slice(0, -domain.length)}@${domain}`;
    }
    return null;
  }
  const local = address.slice(0, at);
  const domain = address.slice(at + 1);
  if (!local || !domain) return null;
  let best: { domain: string; d: number } | null = null;
  for (const candidate of domains) {
    const label = candidate.split(".")[0];
    // Same first label with another ending: arel.edu.com, istanbularel.edu.
    const sameName = domain.split(".")[0] === label;
    const d = sameName ? 1 : distance(domain, candidate);
    if (d <= 2 && (!best || d < best.d)) best = { domain: candidate, d };
  }
  return best ? `${local}@${best.domain}` : null;
}

/** What the sign-up form shows while the address is typed. */
export type UniversityEmailCheck =
  | { kind: "university"; staff: boolean }
  | { kind: "other"; suggestion: string | null };

export function checkUniversityEmail(email: string, config: UniversityConfig): UniversityEmailCheck {
  if (isUniversityEmail(email, config.universityEmailDomains)) {
    return { kind: "university", staff: isStaffEmail(email, config.staffEmailDomains) };
  }
  return { kind: "other", suggestion: suggestUniversityDomain(email, config.universityEmailDomains) };
}
