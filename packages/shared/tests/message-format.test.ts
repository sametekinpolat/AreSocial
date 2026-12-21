import { describe, expect, it } from "vitest";
import { dayLabel, newDay, previewOf } from "../src/message-format";

const NOW = new Date(2026, 11, 21, 15, 0);
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m, d, h).toISOString();

describe("message format", () => {
  it("labels days", () => {
    expect(dayLabel(at(2026, 11, 21, 1), NOW)).toBe("Today");
    expect(dayLabel(at(2026, 11, 20, 23), NOW)).toBe("Yesterday");
    expect(dayLabel(at(2026, 11, 14), NOW)).toBe("Monday, December 14");
    expect(dayLabel(at(2025, 0, 3), NOW)).toBe("January 3, 2025");
  });

  it("puts a separator only where the day changes", () => {
    const dates = [at(2026, 11, 20, 9), at(2026, 11, 20, 10), at(2026, 11, 21, 8)];
    expect(dates.map((_, i) => newDay(dates, i, NOW))).toEqual(["Yesterday", null, "Today"]);
  });

  it("previews the last message", () => {
    const m = { id: "m", conversationId: "c", senderId: "me", body: "Hi", createdAt: at(2026, 11, 21), state: "visible" as const };
    expect(previewOf(m, "me")).toBe("You: Hi");
    expect(previewOf(m, "other")).toBe("Hi");
    expect(previewOf({ ...m, state: "removed", body: null }, "me")).toBe("Message removed by a moderator");
    expect(previewOf(null, "me")).toBe("");
  });
});
