import { z } from "zod";
import { formatDateTime } from "./event-time";
import { ACCOUNT_BEING_DELETED_LABEL } from "./validations/account-deletion";

/**
 * Telling people about moderation decisions (#537): the reasons moderators
 * write, and the notice the person gets, in the words both clients show.
 */

/* ── Reasons ─────────────────────────────────────────────────────────────── */

export const MOD_REASON_MAX = 500;

/** The label of every reason field. The person reads what is written there. */
export const reasonLabel = (required: boolean, question = "Reason") =>
  `${question} (${required ? "" : "optional, "}shown to the user)`;

export const REASON_REQUIRED_MESSAGE = "Write a reason. It is shown to the user.";

/** A moderator's reason, shown in the mod log and to the person it's about. Blank counts as none. */
export const ModReasonSchema = z
  .string()
  .trim()
  .max(MOD_REASON_MAX, `Keep the reason under ${MOD_REASON_MAX} characters.`)
  .optional()
  .transform((s) => s || undefined);

const ModLogDetailsSchema = z.object({ reason: z.string().nullish(), byPlatform: z.boolean().optional() });

/** The parts of a mod log entry's `details` that both clients show: the reason, ready to print, and whether it was done for AreSocial (#408). */
export function modLogDetails(details: unknown): { reason: string | null; forPlatform: boolean } {
  const { reason, byPlatform } = ModLogDetailsSchema.safeParse(details).data ?? {};
  return {
    // Written by the server when an owner's account deletion closed or handed over the community, not by a person.
    reason: !reason ? null : reason === "account_deletion" ? ACCOUNT_BEING_DELETED_LABEL : `“${reason}”`,
    forPlatform: byPlatform ?? false,
  };
}

/* ── Restoring (#454) ────────────────────────────────────────────────────── */

/** How long a community's moderators see and can restore what was removed. Global moderators always can. */
export const RESTORE_WINDOW_DAYS = 30;

/** Who took a post or comment down, for the mod tools. UNKNOWN: an old removal that can't be restored. */
export type GoneBy = "MODERATOR" | "AUTHOR" | "UNKNOWN";

/** The chip on something that is gone. Without `goneBy` the server is older than this. */
export const goneLabel = (goneBy: GoneBy | null | undefined) =>
  goneBy === "AUTHOR" ? "Deleted by author" : goneBy === "UNKNOWN" ? "Deleted" : "Removed";

/** Under the button that restores a post or comment. */
export const restoreHint = (what: "post" | "comment") =>
  `The ${what} comes back with its votes, replies and photos, and its author is told. A ban or mute given with the removal stays.`;

/* ── Site-wide reports ───────────────────────────────────────────────────── */

type Removable = { isDeleted: boolean; removalLevel: string | null } | null;

/**
 * What "Remove" can do for a site-wide report. A message its sender deleted can
 * still be removed: its text is kept for review until it expires. `takesOver`:
 * the community already removed it, and the AreSocial team can make that its own (#454).
 */
export function platformRemoval(report: { post: Removable; comment: Removable; message: { removedAt: unknown } | null }) {
  const content = report.post ?? report.comment;
  const takesOver = !!content?.isDeleted && content.removalLevel === "COMMUNITY";
  return { canRemove: report.message ? !report.message.removedAt : !!content && (!content.isDeleted || takesOver), takesOver };
}

/** On the removal form when it takes over the community's removal. */
export const TAKE_OVER_HINT = "The community already removed this. If you remove it too, only the AreSocial team can restore it.";

/* ── Mutes ───────────────────────────────────────────────────────────────── */

/** How long a mute can last. One without days lasts until it's lifted. */
export const MUTE_LIMITS = { daysMin: 1, daysMax: 365 } as const;

/* ── Notices ─────────────────────────────────────────────────────────────── */

/** `Notification.details` of a MODERATION notification: everything one decision did. */
export const ModerationNoticeSchema = z.object({
  removed: z.enum(["post", "comment", "message"]).nullable(),
  /** `until` is null for a ban, and for a mute that lasts until it's lifted. */
  restriction: z.object({ type: z.enum(["MUTE", "BAN"]), until: z.iso.datetime().nullable() }).nullable(),
  lifted: z.enum(["MUTE", "BAN"]).nullable(),
  /** A global moderator decided, not the community's own team. Never who. */
  byTeam: z.boolean(),
  /** Their community was closed or reopened by the AreSocial team (#408). */
  community: z.enum(["CLOSED", "REOPENED"]).optional(),
  /** A moderator brought back their removed post or comment (#454). */
  restored: z.enum(["post", "comment"]).optional(),
});
export type ModerationNotice = z.infer<typeof ModerationNoticeSchema>;

/** What a MODERATION notification says, reason included, or null when this build can't read it (show `summary`). */
export function moderationNoticeText(n: {
  moderation?: ModerationNotice | null;
  communityName: string | null;
  postTitle: string | null;
  note: string | null;
}): string | null {
  const parsed = ModerationNoticeSchema.safeParse(n.moderation);
  if (!parsed.success) return null;
  const { removed, restriction, lifted, byTeam, community, restored } = parsed.data;
  // Said once, with the first thing that was done.
  let place = n.communityName ? `c/${n.communityName}` : null;
  const where = (preposition: "in" | "from") => {
    const text = place ? ` ${preposition} ${place}` : "";
    if (place) place = "the community";
    return text;
  };

  const did: string[] = [];
  if (removed === "post") did.push(`removed your post${n.postTitle ? ` “${n.postTitle}”` : ""}${where("from")}`);
  if (removed === "comment") did.push(`removed your comment${where("in")}`);
  if (removed === "message") did.push("removed a message you sent");
  if (restriction?.type === "BAN") did.push(`banned you${where("from")}`);
  if (restriction?.type === "MUTE") {
    const end = restriction.until
      ? `until ${formatDateTime(restriction.until)}`
      : "until a moderator lifts it";
    did.push(`muted you${where("in")} ${end}`);
  }
  if (lifted) did.push(lifted === "BAN" ? `lifted your ban${where("from")}` : `lifted your mute${where("in")}`);
  if (community) did.push(`${community === "CLOSED" ? "closed" : "reopened"} your community${n.communityName ? ` c/${n.communityName}` : ""}`);
  if (restored === "post") did.push(`restored your post${n.postTitle ? ` “${n.postTitle}”` : ""}${where("in")}`);
  if (restored === "comment") did.push(`restored your comment${where("in")}`);
  if (!did.length) return null;

  // Lifting, reopening or restoring something needs no explanation.
  const reason = n.note ? ` Reason: ${n.note}` : lifted || restored || community === "REOPENED" ? "" : " No reason was given.";
  return `${byTeam ? "The AreSocial team" : "A moderator"} ${did.join(" and ")}.${reason}`;
}

/**
 * `Notification.details` of a COMMUNITY_ROLE notification. OWNER_LEFT: they
 * became the owner because the previous one's account is gone or going.
 */
export const RoleNoticeSchema = z.object({
  change: z.enum(["MODERATOR_ADDED", "MODERATOR_REMOVED", "OWNER", "OWNER_LEFT"]),
});
export type RoleNotice = z.infer<typeof RoleNoticeSchema>;

/** What a COMMUNITY_ROLE notification says, or null when this build can't read it (show `summary`). */
export function roleNoticeText(n: { role?: RoleNotice | null; communityName: string | null }): string | null {
  const parsed = RoleNoticeSchema.safeParse(n.role);
  if (!parsed.success) return null;
  const community = n.communityName ? `c/${n.communityName}` : "a community";
  return {
    MODERATOR_ADDED: `You are now a moderator of ${community}.`,
    MODERATOR_REMOVED: `You are no longer a moderator of ${community}.`,
    OWNER: `You are now the owner of ${community}.`,
    OWNER_LEFT: `You are now the owner of ${community}, because its previous owner left.`,
  }[parsed.data.change];
}
