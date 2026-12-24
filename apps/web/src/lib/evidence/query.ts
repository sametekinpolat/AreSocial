import { z } from "zod";
import { EVENT_TIME_ZONE_LABEL } from "@aresocial/shared/event-time";
import { SHA256_PATTERN } from "@aresocial/shared/validations/media";

/**
 * What a global moderator typed into the evidence search (#103), read as
 * one kind of lookup. Admins know usernames, emails and post links, not ids.
 */
export type EvidenceLookup =
  | { kind: "hash"; sha256: string }
  | { kind: "post"; postId: string }
  /** A bare id: a user, a post or an evidence record. */
  | { kind: "id"; id: string }
  | { kind: "email"; email: string }
  | { kind: "username"; username: string };

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const POST_LINK = new RegExp(`/comments/(${UUID})(?:[/?#]|$)`, "i");
const BARE_ID = new RegExp(`^${UUID}$`, "i");

export function parseEvidenceQuery(raw: string): EvidenceLookup | null {
  const q = raw.trim();
  if (!q) return null;
  if (SHA256_PATTERN.test(q.toLowerCase())) return { kind: "hash", sha256: q.toLowerCase() };
  const link = POST_LINK.exec(q);
  if (link) return { kind: "post", postId: link[1].toLowerCase() };
  if (BARE_ID.test(q)) return { kind: "id", id: q.toLowerCase() };
  if (z.email().safeParse(q).success) return { kind: "email", email: q };
  const username = q.replace(/^(?:\/?u\/|@)/i, "");
  return /^\S+$/.test(username) ? { kind: "username", username } : null;
}

/** Shown above a lookup, and in its CSV, when a username or email fits more than one account. */
export const severalAccountsText = (count: number) =>
  `${count} accounts matched, for example a deleted account and a newer one with the same email. Check the user of each record.`;

/** "1,240": these numbers are evidence, so never "1.2k". */
export const exactCount = (n: number) => n.toLocaleString("en-GB");

/** "2026-03-01 to 2026-03-31 (whole days, Istanbul time)", for a lookup, its CSV and the access log; null without a period. */
export function recordPeriodText({ from, to }: { from?: string | null; to?: string | null }): string | null {
  if (!from && !to) return null;
  const days = from && to ? `${from} to ${to}` : from ? `from ${from}` : `until ${to}`;
  return `${days} (whole days, ${EVENT_TIME_ZONE_LABEL})`;
}
