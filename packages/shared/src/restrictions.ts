import { formatDateTime } from "./event-time";

/** What a mute and a ban do, in the words both clients show (#401). */
export const RESTRICTION_EFFECTS = {
  MUTE: "Can't post or comment.",
  BAN: "Removed from the community. Can't join, post or comment.",
} as const;

/** What a banned person sees where Join would be, and the start of the API's message for anything a ban stops. */
export const BANNED_MESSAGE = "You are banned from this community.";

/** Why the person can't do something here (#537): the restriction, its end and the reason, where there are any. */
export function restrictionMessage(r: { type: "MUTE" | "BAN"; expiresAt: Date | null; reason: string | null }): string {
  const what = r.type === "BAN" ? BANNED_MESSAGE : "You are muted in this community and can't post or comment.";
  const end = r.expiresAt ? ` This ends on ${formatDateTime(r.expiresAt)}.` : "";
  return `${what}${end}${r.reason ? ` Reason: ${r.reason}` : ""}`;
}
