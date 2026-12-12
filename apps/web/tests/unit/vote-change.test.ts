import { describe, expect, it } from "vitest";
import { setVoteChange, voteChange } from "@/lib/services/votes";

describe("setVoteChange (#176)", () => {
  it("creates, switches and removes like the matching clicks", () => {
    expect(setVoteChange(null, 1)).toEqual(voteChange(null, 1));
    expect(setVoteChange(-1, 1)).toEqual(voteChange(-1, 1));
    expect(setVoteChange(1, 0)).toEqual(voteChange(1, 1));
    expect(setVoteChange(-1, 0)).toEqual(voteChange(-1, -1));
  });

  it("does nothing when the vote is already the target", () => {
    expect(setVoteChange(1, 1)).toBeNull();
    expect(setVoteChange(-1, -1)).toBeNull();
    expect(setVoteChange(null, 0)).toBeNull();
    expect(setVoteChange(undefined, 0)).toBeNull();
  });
});
