import { describe, expect, it } from "vitest";
import { setVoteChange } from "@/lib/services/votes";

describe("setVoteChange (#176, #201)", () => {
  it("creates, switches and removes votes, moving counters and karma", () => {
    expect(setVoteChange(null, 1)).toEqual({ kind: "create", up: 1, down: 0, karma: 1 });
    expect(setVoteChange(null, -1)).toEqual({ kind: "create", up: 0, down: 1, karma: -1 });
    expect(setVoteChange(-1, 1)).toEqual({ kind: "update", up: 1, down: -1, karma: 2 });
    expect(setVoteChange(1, -1)).toEqual({ kind: "update", up: -1, down: 1, karma: -2 });
    expect(setVoteChange(1, 0)).toEqual({ kind: "delete", up: -1, down: 0, karma: -1 });
    expect(setVoteChange(-1, 0)).toEqual({ kind: "delete", up: 0, down: -1, karma: 1 });
  });

  it("does nothing when the vote is already the target", () => {
    expect(setVoteChange(1, 1)).toBeNull();
    expect(setVoteChange(-1, -1)).toBeNull();
    expect(setVoteChange(null, 0)).toBeNull();
    expect(setVoteChange(undefined, 0)).toBeNull();
  });
});
