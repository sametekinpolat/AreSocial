import type { DirectMessage, MessagePerson } from "./api";
import { formatLongDate, formatNumericDate, formatTime, formatWeekdayDate } from "./format";
import { known } from "./unknown";

/** How direct messages read (#340, #341), the same on the web and in the app. */

const GONE_LABEL: Record<Exclude<DirectMessage["state"], "visible">, string> = {
  deleted: "Message deleted",
  removed: "Message removed by a moderator",
};

/** How a message shows when its text is gone, or when this build doesn't know its state (#444). */
export const goneLabel = (state: string): string => known(GONE_LABEL, state, "message state") ?? "Message unavailable";

/**
 * What a message's menu offers (#461), the same on the web and in the app.
 * A message you received can be reported also when you can't read it any
 * more; the server decides whether its text is still kept. Nothing for a
 * message a moderator removed, or a state this build doesn't know.
 */
export function messageActions(state: string, mine: boolean): { copy: boolean; delete: boolean; report: boolean; any: boolean } {
  const visible = state === "visible";
  const report = !mine && (visible || state === "deleted");
  return { copy: visible, delete: visible && mine, report, any: visible || report };
}

/** On the report form, for a message the reporter can't read any more. */
export const HIDDEN_MESSAGE_NOTE = "You can't see this message any more, but moderators can still read it.";

/** "u/ada", or "Deleted account". */
export const personName = (p: Pick<MessagePerson, "handle" | "deleted">) => (p.deleted ? p.handle : `u/${p.handle}`);

/** Who wrote a message, for screen readers: on screen only its side and colour say so (#424). */
export const senderName = (mine: boolean, other: Pick<MessagePerson, "handle" | "deleted">) => (mine ? "You" : personName(other));

/** A longer message is cut when it's read aloud. */
const SPOKEN_MAX = 200;

/** What a screen reader says about new messages from `name` (#424): the message itself, or how many there are. */
export function newMessagesText(messages: Pick<DirectMessage, "body">[], name: string): string {
  if (messages.length > 1) return `${messages.length} new messages from ${name}`;
  const body = messages[0]?.body;
  if (!body) return "";
  // By character, so an emoji isn't cut in half.
  const characters = [...body];
  return `${name}: ${characters.length > SPOKEN_MAX ? `${characters.slice(0, SPOKEN_MAX).join("").trimEnd()}…` : body}`;
}

/** The one-line preview in the inbox. */
export function previewOf(message: DirectMessage | null, viewerId: string | null): string {
  if (!message) return "";
  if (message.state !== "visible") return goneLabel(message.state);
  return `${message.senderId === viewerId ? "You: " : ""}${message.body ?? ""}`;
}

/** Midnight of the calendar day a moment falls on, as if in UTC, so days can be compared and counted. */
function calendarDay(at: Date, timeZone?: string): number {
  if (!timeZone) return Date.UTC(at.getFullYear(), at.getMonth(), at.getDate());
  const [day, month, year] = formatNumericDate(at, timeZone).split("/").map(Number);
  return Date.UTC(year!, month! - 1, day);
}

/** "Today", "Yesterday", "Monday 21 December", or with the year when it isn't this year. In the viewer's zone, or in `timeZone`. */
export function dayLabel(iso: string, now: Date | number = Date.now(), timeZone?: string): string {
  const date = new Date(iso);
  const [day, today] = [calendarDay(date, timeZone), calendarDay(new Date(now), timeZone)];
  const days = Math.round((today - day) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  const sameYear = new Date(day).getUTCFullYear() === new Date(today).getUTCFullYear();
  return sameYear ? formatWeekdayDate(date, timeZone) : formatLongDate(date, timeZone);
}

export const timeLabel = (iso: string, timeZone?: string) => formatTime(iso, timeZone);

/** The day label to show above `dates[i]`, or null when it's the same day as the one before. */
export function newDay(dates: string[], i: number, now: Date | number = Date.now(), timeZone?: string): string | null {
  const label = dayLabel(dates[i]!, now, timeZone);
  return i > 0 && dayLabel(dates[i - 1]!, now, timeZone) === label ? null : label;
}
