import { z } from "zod";
import { SHA256_PATTERN } from "./media";

/** Shared by the evidence screen and its services (#103). */
export const EVIDENCE_LIMITS = {
  queryMax: 300,
  reasonMin: 3,
  reasonMax: 500,
  /** Search results; narrow the search to see older ones. */
  results: 100,
  blockedFiles: 200,
  logPageSize: 50,
  /** Activity records shown on the screen, newest first; the total is shown too. */
  recordsShown: 500,
  /** Activity records in one CSV. More are refused, never cut off: export a shorter period. */
  recordsExported: 50_000,
} as const;

/** Everything a global moderator can do with evidence; each is written to the access log. */
export const EVIDENCE_ACTIONS = [
  "SEARCH",
  "VIEW_FILE",
  "VIEW_REMOVED_MEDIA",
  "LEGAL_HOLD",
  "LEGAL_HOLD_RELEASE",
  "BLOCK_FILE",
  "UNBLOCK_FILE",
  "RECORD_LOOKUP",
  "RECORD_EXPORT",
] as const;
export type EvidenceActionName = (typeof EVIDENCE_ACTIONS)[number];

/** A reason a global moderator must give, which is logged. */
export const reason = (what: string) =>
  z
    .string()
    .trim()
    .min(EVIDENCE_LIMITS.reasonMin, `Give a reason for ${what}.`)
    .max(EVIDENCE_LIMITS.reasonMax, `Keep the reason under ${EVIDENCE_LIMITS.reasonMax} characters.`);

/** A free-text search ("u/name", an email, a post link, a file hash or an id) or exact filters. */
export const EvidenceSearchSchema = z
  .object({
    q: z.string().trim().max(EVIDENCE_LIMITS.queryMax).optional(),
    userId: z.uuid().optional(),
    postId: z.uuid().optional(),
    sha256: z.string().trim().toLowerCase().regex(SHA256_PATTERN).optional(),
  })
  .refine((s) => s.q || s.userId || s.postId || s.sha256, "Type a username, an email, a post link or a file hash.");

export const LegalHoldSchema = z.discriminatedUnion("hold", [
  z.object({ evidenceId: z.uuid(), hold: z.literal(true), reason: reason("the legal hold") }),
  z.object({ evidenceId: z.uuid(), hold: z.literal(false) }),
]);

export const BlockHashSchema = z
  .object({
    sha256: z.string().trim().toLowerCase().regex(SHA256_PATTERN, "That isn't a SHA-256 file hash.").optional(),
    evidenceId: z.uuid().optional(),
    reason: reason("blocking the file"),
  })
  .refine((b) => b.sha256 || b.evidenceId, "Give a file hash or an evidence record.");

export const EvidenceLogQuerySchema = z.object({
  actorId: z.uuid().optional(),
  action: z.enum(EVIDENCE_ACTIONS).optional(),
  /** The id of the last entry already shown. */
  cursor: z.uuid().optional(),
});

/**
 * "Activity records" lookups (#267): every search and export needs a reason,
 * which is logged. `from` and `to` are calendar days in Istanbul time, both
 * included in full (#414); without them all dates match.
 */
export const RecordLookupSchema = z
  .object({
    q: z
      .string()
      .trim()
      .min(1, "Type a username, an email, a post link or an id.")
      .max(EVIDENCE_LIMITS.queryMax),
    reason: reason("the lookup, such as a legal request number or a takeover report"),
    from: z.iso.date("The first day isn't a date.").optional(),
    to: z.iso.date("The last day isn't a date.").optional(),
  })
  .refine((l) => !l.from || !l.to || l.from <= l.to, "The first day can't be after the last day.");

export const LEGAL_HOLD_KINDS = ["USER", "POST", "COMMENT"] as const;
export type LegalHoldKindName = (typeof LEGAL_HOLD_KINDS)[number];

/** Keeps a user's, a post's or a comment's activity records past the retention period (#267). */
export const RecordHoldSchema = z.discriminatedUnion("hold", [
  z.object({ kind: z.enum(LEGAL_HOLD_KINDS), targetId: z.uuid(), hold: z.literal(true), reason: reason("the legal hold") }),
  z.object({ kind: z.enum(LEGAL_HOLD_KINDS), targetId: z.uuid(), hold: z.literal(false) }),
]);
