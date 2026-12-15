import { describe, expect, it } from "vitest";
import { POST_EXCERPT_LENGTH, postExcerpt } from "../src/posts";

describe("postExcerpt (#206)", () => {
  it("keeps short bodies whole, folding whitespace", () => {
    expect(postExcerpt("  Hello\n\nworld  ")).toBe("Hello world");
    expect(postExcerpt(null)).toBe("");
  });

  it("cuts long bodies at a word and marks the cut", () => {
    const body = Array.from({ length: 100 }, () => "abcdefg").join(" ");
    const excerpt = postExcerpt(body);
    expect(excerpt.endsWith("abcdefg…")).toBe(true);
    expect(excerpt.length).toBeLessThanOrEqual(POST_EXCERPT_LENGTH + 1);
  });

  it("cuts mid-word only when there is no space to cut at", () => {
    expect(postExcerpt("x".repeat(500), 10)).toBe(`${"x".repeat(10)}…`);
  });
});
