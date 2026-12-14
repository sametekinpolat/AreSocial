/**
 * Date and time helpers for scheduling an event (#163), the same rules as
 * the web's form: a local date plus start and end times, where an end at
 * or before the start means the next day. Times go to the API as UTC ISO
 * strings, so the server never has to guess the moderator's timezone.
 */

const pad = (n: number) => String(n).padStart(2, "0");

/** A local date as `YYYY-MM-DD`. */
export const toDateValue = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** The next `count` days as `YYYY-MM-DD`, starting today. */
export function upcomingDays(from: Date, count: number) {
  return Array.from({ length: count }, (_, i) => toDateValue(new Date(from.getFullYear(), from.getMonth(), from.getDate() + i)));
}

/** "18:00", "9:5" or "0930" → "18:00", "09:05", "09:30"; `null` if it isn't a time. */
export function parseTime(text: string): string | null {
  const match = /^\s*(\d{1,2})(?::|\.)?(\d{2})?\s*$/.exec(text);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2] ?? 0);
  if (h > 23 || m > 59) return null;
  return `${pad(h)}:${pad(m)}`;
}

/** A local date and `HH:MM` as a Date in this device's timezone. */
export function combine(date: string, time: string | null): Date | null {
  if (!date || !time) return null;
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const result = new Date(y, mo - 1, d, h, mi);
  return isNaN(result.getTime()) ? null : result;
}

export function addHours(time: string, hours: number) {
  const [h, m] = time.split(":").map(Number);
  return `${pad((h + hours) % 24)}:${pad(m)}`;
}

/** Start and end of the event; an end at or before the start rolls to the next day. */
export function eventWindow(date: string, startText: string, endText: string) {
  const start = combine(date, parseTime(startText));
  let end = combine(date, parseTime(endText));
  let endsNextDay = false;
  if (start && end && end <= start) {
    end = new Date(end.getTime() + 86_400_000);
    endsNextDay = true;
  }
  return { start, end, endsNextDay };
}

/** The first problem with the times, in the web form's words, or `null`. */
export function timeProblem(start: Date | null, end: Date | null, now: number) {
  if (!start || !end) return "Pick a date, start and end time.";
  if (start.getTime() <= now) return "The event has to start in the future.";
  return null;
}
