import { describe, expect, it } from "vitest";
import { inOrder, swapped } from "@/lib/move-order";
import { isFullOrder } from "@/lib/services/community-lists";

/** Putting rules and flairs in order (#381). */

const items = ["a", "b", "c"].map((id) => ({ id }));

describe("swapped", () => {
  it("swaps two places, and nothing past the ends", () => {
    expect(swapped(["a", "b", "c"], 1, 0)).toEqual(["b", "a", "c"]);
    expect(swapped(["a", "b", "c"], 0, -1)).toBeNull();
    expect(swapped(["a", "b", "c"], 2, 3)).toBeNull();
  });
});

describe("inOrder", () => {
  it("shows items the order doesn't know last, and skips ids that are gone", () => {
    expect(inOrder(items, ["c", "gone", "b"]).map((i) => i.id)).toEqual(["c", "b", "a"]);
  });
});

describe("isFullOrder", () => {
  it.each([
    ["every id once", ["c", "a", "b"], true],
    ["a missing id", ["a", "b"], false],
    ["a repeated id", ["a", "b", "b"], false],
    ["an unknown id", ["a", "b", "x"], false],
    ["one too many", ["a", "b", "c", "x"], false],
  ])("%s", (_, ids, full) => expect(isFullOrder(items, ids)).toBe(full));
});
