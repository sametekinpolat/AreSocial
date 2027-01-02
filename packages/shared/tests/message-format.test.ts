import { describe, expect, it } from "vitest";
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
