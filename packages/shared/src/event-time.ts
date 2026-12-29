import { CLOCK, DATE_LOCALE } from "./format";

/**
 * Event times (#360). Events happen on campus, so everyone sees them, and
 * organisers type them, in Istanbul time. Deadlines and security emails use
 * it too (#493). Every formatter names the zone: the web server (UTC), the
 * browser and the phone then print the same text.
 */

export const EVENT_TIME_ZONE = "Europe/Istanbul";
/** Shown to people whose device is in another zone. */
export const EVENT_TIME_ZONE_LABEL = "Istanbul time";

const formatter = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(DATE_LOCALE, { ...options, timeZone: EVENT_TIME_ZONE });

const MONTH = formatter({ month: "short" });
const DAY = formatter({ day: "numeric" });
const WEEKDAY = formatter({ weekday: "long" });
const TIME = formatter(CLOCK);
const DATE = formatter({ day: "2-digit", month: "2-digit", year: "numeric" });
// A calendar date has no zone: it is read and printed in UTC.
const DAY_LABEL = new Intl.DateTimeFormat(DATE_LOCALE, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

const DATE_TIME = formatter({ day: "numeric", month: "short", year: "numeric", ...CLOCK });

/** "30 Dec 2026, 14:00 (Istanbul time)": a moment inside a sentence. */
export const formatDateTime = (at: string | Date) => `${DATE_TIME.format(new Date(at))} (${EVENT_TIME_ZONE_LABEL})`;

const LONG_DATE = formatter({ day: "numeric", month: "long", year: "numeric" });

/** "30 December 2026", the day in Istanbul: for a deadline or notice without a time. */
export const formatIstanbulDate = (at: string | Date) => LONG_DATE.format(new Date(at));

const MINUTE = 60_000;
const DAY_MINUTES = 24 * 60;

/** The parts of an event's start or end that screens show: "Jan", "15", "Friday", "18:00". */
export function eventTimeParts(at: string | Date) {
  const date = new Date(at);
  return { month: MONTH.format(date), day: DAY.format(date), weekday: WEEKDAY.format(date), time: TIME.format(date) };
}

/** The event zone's minutes ahead of UTC at a moment, from the zone's own data. */
function offsetMinutes(at: Date) {
  const [hours, minutes] = TIME.format(at).split(":").map(Number);
  const ahead = hours * 60 + minutes - (at.getUTCHours() * 60 + at.getUTCMinutes());
  // The two clocks may be on different days: bring it into -12h to +12h.
  return ((ahead + DAY_MINUTES * 1.5) % DAY_MINUTES) - DAY_MINUTES / 2;
}

/** A typed `YYYY-MM-DD` and `HH:MM` in the event zone as a Date; `null` if either is missing or invalid. */
export function eventTimeToDate(date: string, time: string | null): Date | null {
  if (!date || !time) return null;
  const typed = new Date(`${date}T${time}:00Z`);
  if (isNaN(typed.getTime())) return null;
  // The offset at the typed clock time read as UTC, then again at the moment
  // that gives, in case the zone's offset changes in between.
  const guess = new Date(typed.getTime() - offsetMinutes(typed) * MINUTE);
  return new Date(typed.getTime() - offsetMinutes(guess) * MINUTE);
}

/** The event zone's calendar date at a moment, as `YYYY-MM-DD`. */
export function eventDateValue(at: Date): string {
  const [day, month, year] = DATE.format(at).split("/");
  return `${year}-${month}-${day}`;
}

/** The next `count` calendar dates in the event zone, starting with the one at `from`. */
export function upcomingEventDays(from: Date, count: number): string[] {
  const today = Date.parse(`${eventDateValue(from)}T00:00:00Z`);
  return Array.from({ length: count }, (_, i) => new Date(today + i * DAY_MINUTES * MINUTE).toISOString().slice(0, 10));
}

/** A `YYYY-MM-DD` date for a list of days: "Fri, 15 Jan". */
export function eventDayLabel(date: string): string {
  return DAY_LABEL.format(new Date(`${date}T00:00:00Z`));
}

/** Whether this device's clock agrees with the event zone at a moment. */
export function deviceSharesEventZone(at: string | Date): boolean {
  const date = new Date(at);
  return -date.getTimezoneOffset() === offsetMinutes(date);
}
