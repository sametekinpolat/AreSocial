import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  commentPath,
  displayName,
  formatCount,
  formatFullDate,
  formatLongDate,
  formatMonthYear,
  formatRelativeDate,
  formatShortDate,
  formatTime,
  formatTotal,
  formatWeekdayDate,
  groupByAge,
  handleLabel,
  initialsFrom,
} from "@/lib/format";

const NOW = new Date("2026-12-10T12:00:00Z");
const ago = (ms: number) => new Date(NOW.getTime() - ms);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe("formatRelativeDate", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it.each([
    [30_000, "just now"],
    [5 * MIN, "5m ago"],
    [3 * HOUR, "3h ago"],
    [2 * DAY, "2d ago"],
  ])("formats %ims ago as %s", (ms, expected) => {
    expect(formatRelativeDate(ago(ms))).toBe(expected);
  });

  it("accepts ISO strings and can drop the suffix", () => {
    expect(formatRelativeDate(ago(5 * MIN).toISOString(), { suffix: false })).toBe("5m");
  });

  it("switches to a calendar date after a week", () => {
    expect(formatRelativeDate(ago(10 * DAY))).toBe(formatShortDate(ago(10 * DAY)));
  });

  it("treats future dates as just now", () => {
    expect(formatRelativeDate(new Date(NOW.getTime() + HOUR))).toBe("just now");
  });
});

describe("formatCount", () => {
  it.each([
    [0, "0"],
    [999, "999"],
    [1000, "1k"],
    [1250, "1.3k"],
    [9999, "10k"],
    [15_400, "15k"],
    [1_000_000, "1m"],
    [1_500_000, "1.5m"],
    [-1250, "-1.3k"],
  ])("%i → %s", (n, expected) => {
    expect(formatCount(n)).toBe(expected);
  });
});

describe("formatTotal", () => {
  it("adds a plus only when there are more", () => {
    expect(formatTotal(200)).toBe("200");
    expect(formatTotal(200, false)).toBe("200");
    expect(formatTotal(200, true)).toBe("200+");
  });
});

describe("initialsFrom", () => {
  it.each([
    ["ada", "AD"],
    ["ada lovelace", "AL"],
    ["ada.lovelace", "AL"],
    ["u/ada_lovelace", "AL"],
    ["c/arel", "AR"],
    ["u/x", "X"],
    ["", "?"],
    [null, "?"],
    [undefined, "?"],
  ])("%s → %s", (name, expected) => {
    expect(initialsFrom(name)).toBe(expected);
  });
});

describe("displayName", () => {
  it("prefers username, then name, then a placeholder from the id", () => {
    const id = "3f9a2c71-0000-4000-8000-000000000000";
    expect(displayName({ id, username: "ada", name: "Ada" })).toBe("ada");
    expect(displayName({ id, name: "Ada" })).toBe("Ada");
    expect(displayName({ id })).toBe("user_3f9a2c");
  });

  it("never derives a name from an email address (#161)", () => {
    const withEmail = { id: "3f9a2c71-0000-4000-8000-000000000000", email: "lovelace@x.io" };
    expect(displayName(withEmail)).toBe("user_3f9a2c");
    expect(displayName({ email: "lovelace@x.io" } as object)).toBe("unknown");
  });

  it("uses the fallback when nothing is known", () => {
    expect(displayName(null)).toBe("unknown");
    expect(displayName({}, "deleted")).toBe("deleted");
  });
});

describe("handleLabel", () => {
  it("prefixes u/ only for a username", () => {
    expect(handleLabel("ada", "ada")).toBe("u/ada");
    expect(handleLabel("Ada Lovelace", null)).toBe("Ada Lovelace");
    expect(handleLabel("user_3f9a2c", null)).toBe("user_3f9a2c");
  });
});

describe("dates and times (#493)", () => {
  // Local times: these formats follow the viewer's own zone.
  const evening = new Date(2026, 11, 22, 18, 5);

  it("puts the day first and uses the 24-hour clock", () => {
    expect(formatShortDate(evening)).toBe("22 Dec 2026");
    expect(formatLongDate(evening)).toBe("22 December 2026");
    expect(formatWeekdayDate(evening)).toBe("Tuesday 22 December");
    expect(formatMonthYear(evening)).toBe("December 2026");
    expect(formatTime(evening)).toBe("18:05");
    expect(formatFullDate(evening)).toBe("22 Dec 2026, 18:05");
  });

  it("shows just after midnight as 00, not 12 or 24", () => {
    const midnight = new Date(2026, 11, 22, 0, 5);
    expect(formatTime(midnight)).toBe("00:05");
    expect(formatFullDate(midnight)).toBe("22 Dec 2026, 00:05");
  });

  it("shortens September as British English does", () => {
    expect(formatShortDate(new Date(2026, 8, 8, 12))).toBe("8 Sept 2026");
  });

  it("writes a named zone's date, for the web server (#520)", () => {
    const night = "2026-11-30T22:30:00.000Z";
    const both = (format: (at: string, timeZone?: string) => string) => [format(night, "UTC"), format(night, "Europe/Istanbul")];
    expect(both(formatMonthYear)).toEqual(["November 2026", "December 2026"]);
    expect(both(formatShortDate)).toEqual(["30 Nov 2026", "1 Dec 2026"]);
    expect(both(formatFullDate)).toEqual(["30 Nov 2026, 22:30", "1 Dec 2026, 01:30"]);
    const now = Date.parse("2026-12-20T00:00:00Z");
    expect(formatRelativeDate(night, { now, timeZone: "Europe/Istanbul" })).toBe("1 Dec 2026");
    expect(formatRelativeDate(night, { now: Date.parse(night) + 5 * 60_000 })).toBe("5m ago");
  });

  it("reads the dates the API sends", () => {
    expect(formatFullDate(evening.toISOString())).toBe("22 Dec 2026, 18:05");
  });
});

describe("groupByAge", () => {
  const now = NOW.getTime();

  it("buckets by elapsed time and keeps input order inside a bucket", () => {
    const items = [
      { id: "h1", at: ago(1 * HOUR) },
      { id: "d3", at: ago(3 * DAY) },
      { id: "h2", at: ago(2 * HOUR) },
      { id: "d20", at: ago(20 * DAY) },
      { id: "d60", at: ago(60 * DAY).toISOString() },
    ];

    expect(groupByAge(items, (i) => i.at, now)).toEqual([
      { label: "Last 24 hours", items: [items[0], items[2]] },
      { label: "This week", items: [items[1]] },
      { label: "This month", items: [items[3]] },
      { label: "Earlier", items: [items[4]] },
    ]);
  });

  it("puts exactly 24 hours into this week, not the last 24 hours", () => {
    const [group] = groupByAge([ago(DAY)], (d) => d, now);
    expect(group.label).toBe("This week");
  });

  it("returns no groups for no items", () => {
    expect(groupByAge([], () => NOW, now)).toEqual([]);
  });
});

describe("commentPath (#419)", () => {
  it("is the post's address with the comment", () => {
    expect(commentPath("chess", "p1", "Exam tips!", "c1")).toBe("/communities/chess/comments/p1/exam_tips?comment=c1");
  });
});
