import { describe, expect, it } from "vitest";
import { charCountMessage, charCountStage } from "../src/char-count";

describe("character counter (#424)", () => {
  it.each([
    [0, "room", ""],
    [270, "room", ""],
    [271, "near", "29 characters left"],
    [299, "near", "1 character left"],
    [300, "full", "Character limit reached"],
    [301, "over", "1 character over the limit"],
    [305, "over", "5 characters over the limit"],
  ])("at %i of 300 it is %s and says %j", (count, stage, message) => {
    expect(charCountStage(count, 300)).toBe(stage);
    expect(charCountMessage(count, 300)).toBe(message);
  });
});
