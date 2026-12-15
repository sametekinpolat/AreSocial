import { describe, expect, it } from "vitest";
import { applyVote, targetVote } from "@/lib/votes";

describe("vote targets (#201)", () => {
  it("sends the vote the screen will show, never a toggle", () => {
    expect(targetVote(null, 1)).toBe(1);
    expect(targetVote(1, 1)).toBe(0);
    expect(targetVote(-1, 1)).toBe(1);
    expect(targetVote(1, -1)).toBe(-1);
    expect(targetVote(-1, -1)).toBe(0);
  });

  it("moves the counts like the server will", () => {
    const start = { up: 5, down: 2, mine: null };
    expect(applyVote(start, 1)).toEqual({ up: 6, down: 2, mine: 1 });
    expect(applyVote({ up: 6, down: 2, mine: 1 }, -1)).toEqual({ up: 5, down: 3, mine: -1 });
    expect(applyVote({ up: 5, down: 3, mine: -1 }, 0)).toEqual({ up: 5, down: 2, mine: null });
    expect(applyVote(start, 0)).toEqual(start);
  });
});
