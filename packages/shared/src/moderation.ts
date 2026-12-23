import { z } from "zod";
import { EVENT_TIME_ZONE, EVENT_TIME_ZONE_LABEL } from "./event-time";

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

/* ── Notices ─────────────────────────────────────────────────────────────── */

/** `Notification.details` of a MODERATION notification: everything one decision did. */
export const ModerationNoticeSchema = z.object({
  removed: z.enum(["post", "comment", "message"]).nullable(),
  /** `until` is null for a ban, and for a mute that lasts until it's lifted. */
  restriction: z.object({ type: z.enum(["MUTE", "BAN"]), until: z.iso.datetime().nullable() }).nullable(),
  lifted: z.enum(["MUTE", "BAN"]).nullable(),
  /** A global moderator decided, not the community's own team. Never who. */
  byTeam: z.boolean(),
});
export type ModerationNotice = z.infer<typeof ModerationNoticeSchema>;

// Istanbul time, named, so the web server, the browser and the phone print the same text.
const UNTIL = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: EVENT_TIME_ZONE,
});

/** What a MODERATION notification says, reason included, or null when this build can't read it (show `summary`). */
export function moderationNoticeText(n: {
  moderation?: ModerationNotice | null;
  communityName: string | null;
  postTitle: string | null;
  note: string | null;
}): string | null {
  const parsed = ModerationNoticeSchema.safeParse(n.moderation);
  if (!parsed.success) return null;
  const { removed, restriction, lifted, byTeam } = parsed.data;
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
      ? `until ${UNTIL.format(new Date(restriction.until))} (${EVENT_TIME_ZONE_LABEL})`
      : "until a moderator lifts it";
    did.push(`muted you${where("in")} ${end}`);
  }
  if (lifted) did.push(lifted === "BAN" ? `lifted your ban${where("from")}` : `lifted your mute${where("in")}`);
  if (!did.length) return null;

  // Lifting something needs no explanation.
  const reason = n.note ? ` Reason: ${n.note}` : lifted ? "" : " No reason was given.";
  return `${byTeam ? "The AreSocial team" : "A moderator"} ${did.join(" and ")}.${reason}`;
}
