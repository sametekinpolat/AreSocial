import type { DirectMessage } from "./api";
import { known } from "./unknown";

/** How direct messages read (#340, #341), the same on the web and in the app. */

const GONE_LABEL: Record<Exclude<DirectMessage["state"], "visible">, string> = {
  deleted: "Message deleted",
  removed: "Message removed by a moderator",
};

/** How a message shows when its text is gone, or when this build doesn't know its state (#444). */
export const goneLabel = (state: string): string => known(GONE_LABEL, state, "message state") ?? "Message unavailable";

/** The one-line preview in the inbox. */
export function previewOf(message: DirectMessage | null, viewerId: string | null): string {
  if (!message) return "";
  if (message.state !== "visible") return goneLabel(message.state);
  return `${message.senderId === viewerId ? "You: " : ""}${message.body ?? ""}`;
}

const DAY = new Intl.DateTimeFormat("en", { weekday: "long", day: "numeric", month: "long" });
const DAY_YEAR = new Intl.DateTimeFormat("en", { day: "numeric", month: "long", year: "numeric" });
const TIME = new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit" });

/** "Today", "Yesterday", "Monday 21 December", or with the year when it isn't this year. */
export function dayLabel(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((start(now) - start(date)) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return date.getFullYear() === now.getFullYear() ? DAY.format(date) : DAY_YEAR.format(date);
}

export const timeLabel = (iso: string) => TIME.format(new Date(iso));

/** The day label to show above `dates[i]`, or null when it's the same day as the one before. */
export function newDay(dates: string[], i: number, now = new Date()): string | null {
  const label = dayLabel(dates[i]!, now);
  return i > 0 && dayLabel(dates[i - 1]!, now) === label ? null : label;
}
