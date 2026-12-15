import { describe, expect, it } from "vitest";
import { inlineRuns, sortMarks } from "../src/rich-text/inline-runs";
import type { RichTextInline, RichTextMark } from "../src/rich-text/schema";

const text = (t: string, ...marks: RichTextMark[]): RichTextInline => ({ type: "text", text: t, ...(marks.length ? { marks } : {}) });
const br: RichTextInline = { type: "hardBreak" };
const spoiler: RichTextMark = { type: "spoiler" };
const bold: RichTextMark = { type: "bold" };
const link = (href: string): RichTextMark => ({ type: "link", attrs: { href } });

describe("sortMarks", () => {
  it("puts marks inside out, with the link outermost", () => {
    expect(sortMarks([link("https://a.b"), spoiler, { type: "code" }, bold]).map((m) => m.type)).toEqual([
      "code",
      "bold",
      "spoiler",
      "link",
    ]);
  });
});

describe("inlineRuns", () => {
  it("keeps plain text and line breaks as they are", () => {
    expect(inlineRuns([text("a", bold), br, text("b")])).toEqual([
      { type: "text", text: "a", marks: [bold] },
      { type: "hardBreak" },
      { type: "text", text: "b", marks: [] },
    ]);
  });

  it("groups neighbouring spoiler text with different marks into one spoiler", () => {
    expect(inlineRuns([text("x "), text("bold", bold, spoiler), text(" plain", spoiler), text(" y")])).toEqual([
      { type: "text", text: "x ", marks: [] },
      {
        type: "spoiler",
        link: null,
        parts: [
          { type: "text", text: "bold", marks: [bold] },
          { type: "text", text: " plain", marks: [] },
        ],
      },
      { type: "text", text: " y", marks: [] },
    ]);
  });

  it("keeps a line break between spoiler pieces inside the spoiler", () => {
    const [run] = inlineRuns([text("a", spoiler), br, text("b", spoiler)]);
    expect(run).toMatchObject({ type: "spoiler", parts: [{ text: "a" }, { type: "hardBreak" }, { text: "b" }] });
  });

  it("ends the spoiler at a line break that isn't followed by more spoiler", () => {
    expect(inlineRuns([text("a", spoiler), br, text("b")]).map((r) => r.type)).toEqual(["spoiler", "hardBreak", "text"]);
  });

  it("puts the link outside the spoiler, and splits spoilers under different links", () => {
    const runs = inlineRuns([
      text("a", spoiler, link("https://one.example")),
      text("b", bold, spoiler, link("https://one.example")),
      text("c", spoiler, link("https://two.example")),
      text("d", spoiler),
    ]);
    expect(runs).toEqual([
      {
        type: "spoiler",
        link: link("https://one.example"),
        parts: [
          { type: "text", text: "a", marks: [] },
          { type: "text", text: "b", marks: [bold] },
        ],
      },
      { type: "spoiler", link: link("https://two.example"), parts: [{ type: "text", text: "c", marks: [] }] },
      { type: "spoiler", link: null, parts: [{ type: "text", text: "d", marks: [] }] },
    ]);
  });
});
