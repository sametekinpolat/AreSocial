import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { deviceSharesEventZone, eventDateValue, eventDayLabel, eventTimeParts, eventTimeToDate, formatDateTime, formatIstanbulDate, upcomingEventDays } from "../src/event-time";

/** Event times are Istanbul time (#360), whatever zone the device or server is in. */

const original = process.env.TZ;
afterEach(() => {
  if (original === undefined) delete process.env.TZ;
  else process.env.TZ = original;
});

describe.each([
  ["UTC", 0],
  ["Europe/Istanbul", -180],
  ["America/New_York", 300],
  ["Asia/Tokyo", -540],
])("on a device in %s", (zone, offset) => {
  beforeEach(() => {
    process.env.TZ = zone;
    // Fails if the zone didn't take, which would make the tests below prove nothing.
    expect(new Date("2027-01-15T12:00:00Z").getTimezoneOffset()).toBe(offset);
  });

  it("shows an evening event", () => {
    expect(eventTimeParts("2027-01-15T15:00:00.000Z")).toEqual({ month: "Jan", day: "15", weekday: "Friday", time: "18:00" });
  });

  it("shows a deadline's Istanbul day and time (#493)", () => {
    const at = "2026-12-22T21:05:00.000Z";
    expect(formatIstanbulDate(at)).toBe("23 December 2026");
    expect(formatDateTime(at)).toBe("23 Dec 2026, 00:05 (Istanbul time)");
  });

  it("shows the Istanbul day just after midnight, as 00 and not 24", () => {
    expect(eventTimeParts("2027-01-31T21:05:00.000Z")).toEqual({ month: "Feb", day: "1", weekday: "Monday", time: "00:05" });
  });

  it("shows both ends of an event that ends the next day", () => {
    const start = eventTimeToDate("2027-01-15", "22:00")!;
    const end = new Date(start.getTime() + 3 * 3_600_000);
    expect(eventTimeParts(start)).toMatchObject({ weekday: "Friday", time: "22:00" });
    expect(eventTimeParts(end)).toMatchObject({ weekday: "Saturday", time: "01:00" });
  });

  it.each(["00:00", "00:30", "02:59", "18:00", "23:59"])("reads a typed %s as Istanbul time and shows it back", (time) => {
    const at = eventTimeToDate("2027-07-01", time)!;
    expect(at.toISOString()).toBe(new Date(`2027-07-01T${time}:00+03:00`).toISOString());
    expect(eventTimeParts(at).time).toBe(time);
    expect(eventDateValue(at)).toBe("2027-07-01");
  });

  it("follows the zone's own clock changes, from when it had them", () => {
    expect(eventTimeToDate("2015-01-15", "18:00")!.toISOString()).toBe("2015-01-15T16:00:00.000Z");
    expect(eventTimeToDate("2015-07-15", "18:00")!.toISOString()).toBe("2015-07-15T15:00:00.000Z");
    // Clocks went forward at 03:00 on 29 March 2015.
    expect(eventTimeToDate("2015-03-29", "02:30")!.toISOString()).toBe("2015-03-29T00:30:00.000Z");
    expect(eventTimeToDate("2015-03-29", "04:30")!.toISOString()).toBe("2015-03-29T01:30:00.000Z");
  });

  it("lists days from today in Istanbul, across a year's end", () => {
    // 00:30 on 31 December in Istanbul, still the 30th in UTC.
    const from = new Date("2026-12-30T21:30:00.000Z");
    expect(upcomingEventDays(from, 3)).toEqual(["2026-12-31", "2027-01-01", "2027-01-02"]);
  });

  it("labels a day with that date, day first", () => {
    expect(eventDayLabel("2027-01-15")).toMatch(/^Fri,? 15 Jan$/);
  });
});

it.each([
  ["", "18:00"],
  ["2027-01-15", ""],
  ["2027-01-15", null],
  ["not a date", "18:00"],
  ["2027-01-15", "25:00"],
])("has no time for %j and %j", (date, time) => {
  expect(eventTimeToDate(date, time)).toBeNull();
});

it.each([
  ["Europe/Istanbul", true],
  ["Asia/Riyadh", true], // another name for the same clock
  ["UTC", false],
  ["America/New_York", false],
  ["Pacific/Kiritimati", false],
])("tells whether a device in %s shows the same clock", (zone, shares) => {
  process.env.TZ = zone;
  expect(deviceSharesEventZone("2027-01-15T15:00:00.000Z")).toBe(shares);
});
