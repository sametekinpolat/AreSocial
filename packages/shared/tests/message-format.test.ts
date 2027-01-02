import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { dayLabel, messageActions, newDay, newMessagesText, personName, previewOf, senderName, timeLabel } from "../src/message-format";

const NOW = new Date(2026, 11, 21, 15, 0);
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m, d, h).toISOString();

describe("message format", () => {
  it("labels days", () => {
    expect(dayLabel(at(2026, 11, 21, 1), NOW)).toBe("Today");
    expect(dayLabel(at(2026, 11, 20, 23), NOW)).toBe("Yesterday");
    expect(dayLabel(at(2026, 11, 14), NOW)).toBe("Monday 14 December");
    expect(dayLabel(at(2025, 0, 3), NOW)).toBe("3 January 2025");
  });

  it("shows times on the 24-hour clock (#493)", () => {
    expect(timeLabel(at(2026, 11, 21, 18))).toBe("18:00");
    expect(timeLabel(at(2026, 11, 21, 0))).toBe("00:00");
  });

  it("puts a separator only where the day changes", () => {
    const dates = [at(2026, 11, 20, 9), at(2026, 11, 20, 10), at(2026, 11, 21, 8)];
    expect(dates.map((_, i) => newDay(dates, i, NOW))).toEqual(["Yesterday", null, "Today"]);
  });

  it.each([
    ["visible", true, ["copy", "delete"]],
    ["visible", false, ["copy", "report"]],
    ["deleted", true, []],
    ["deleted", false, ["report"]],
    ["removed", true, []],
    ["removed", false, []],
    ["a newer state", true, []],
    ["a newer state", false, []],
  ])("offers the right actions for a %s message, mine: %s (#461)", (state, mine, offered) => {
    const { any, ...actions } = messageActions(state, mine);
    expect(Object.entries(actions).flatMap(([name, on]) => (on ? [name] : []))).toEqual(offered);
    expect(any).toBe(offered.length > 0);
  });

  it("previews the last message", () => {
    const m = { id: "m", conversationId: "c", senderId: "me", body: "Hi", createdAt: at(2026, 11, 21), state: "visible" as const };
    expect(previewOf(m, "me")).toBe("You: Hi");
    expect(previewOf(m, "other")).toBe("Hi");
    expect(previewOf({ ...m, state: "removed", body: null }, "me")).toBe("Message removed by a moderator");
    expect(previewOf(null, "me")).toBe("");
  });

  it("names the sender (#424)", () => {
    const ada = { handle: "ada", deleted: false };
    expect(senderName(true, ada)).toBe("You");
    expect(senderName(false, ada)).toBe("u/ada");
    expect(personName({ handle: "Deleted account", deleted: true })).toBe("Deleted account");
  });

  it("says a new message in full, cuts a long one, and counts several (#424)", () => {
    expect(newMessagesText([{ body: "See you at noon" }], "u/ada")).toBe("u/ada: See you at noon");
    expect(newMessagesText([{ body: "a".repeat(200) }], "u/ada")).toBe(`u/ada: ${"a".repeat(200)}`);
    expect(newMessagesText([{ body: "😀".repeat(201) }], "u/ada")).toBe(`u/ada: ${"😀".repeat(200)}…`);
    expect(newMessagesText([{ body: "One" }, { body: "Two" }], "u/ada")).toBe("2 new messages from u/ada");
    expect(newMessagesText([], "u/ada")).toBe("");
  });
});

describe("in a named zone, as the web server writes them (#520)", () => {
  const original = process.env.TZ;
  beforeEach(() => void (process.env.TZ = "America/New_York"));
  afterEach(() => {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  });
  // 01:30 on 11 December in Istanbul, and still the 10th in UTC and in New York.
  const night = "2026-12-10T22:30:00.000Z";
  const now = Date.parse("2026-12-11T09:00:00.000Z");

  it("takes the time and the day from that zone", () => {
    expect(timeLabel(night, "Europe/Istanbul")).toBe("01:30");
    expect(dayLabel(night, now, "Europe/Istanbul")).toBe("Today");
    expect(dayLabel(night, now, "UTC")).toBe("Yesterday");
    expect(dayLabel(night, now + 86_400_000 * 5, "Europe/Istanbul")).toBe("Friday 11 December");
  });

  it("takes the year from that zone", () => {
    const newYear = "2026-12-31T22:30:00.000Z";
    expect(dayLabel(newYear, Date.parse("2027-02-01T09:00:00Z"), "Europe/Istanbul")).toBe("Friday 1 January");
    expect(dayLabel(newYear, Date.parse("2027-02-01T09:00:00Z"), "UTC")).toBe("31 December 2026");
  });

  it("puts the separator where that zone's day changes", () => {
    const dates = ["2026-12-10T20:30:00.000Z", night];
    expect(dates.map((_, i) => newDay(dates, i, now, "Europe/Istanbul"))).toEqual(["Yesterday", "Today"]);
    expect(dates.map((_, i) => newDay(dates, i, now, "UTC"))).toEqual(["Yesterday", null]);
  });

  it("uses the device's zone when none is named", () => {
    expect(dayLabel(night, now)).toBe("Yesterday");
  });
});
