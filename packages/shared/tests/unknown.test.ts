import { afterEach, describe, expect, it, vi } from "vitest";
import { goneLabel, previewOf } from "../src/message-format";
import type { RichTextDoc } from "../src/rich-text/schema";
import { EDITOR_SAMPLE_DOC } from "../src/rich-text/editor";
import { hasUnknownRichText, readableDoc } from "../src/rich-text/unknown";
import { known, warnUnknown } from "../src/unknown";

/** Values newer than this build (#444). */

const doc = (...content: unknown[]) => ({ type: "doc", content }) as RichTextDoc;
const text = (t: string, ...marks: string[]) => ({ type: "text", text: t, ...(marks.length ? { marks: marks.map((type) => ({ type })) } : {}) });
const p = (...content: unknown[]) => ({ type: "paragraph", content });
const NOTICE = "Update the app";
const notice = p({ type: "text", text: NOTICE, marks: [{ type: "italic" }] });
const read = (...content: unknown[]) => readableDoc(doc(...content), NOTICE).content;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("known", () => {
  it("finds an entry, and is undefined for anything else, built-in names too", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(known({ A: 1 }, "A", "letter")).toBe(1);
    expect(known({ A: 1 }, "B", "letter")).toBeUndefined();
    expect(known({ A: 1 }, "toString", "letter")).toBeUndefined();
  });

  it("warns once per value, and never in production", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    warnUnknown("colour", "mauve");
    warnUnknown("colour", "mauve");
    expect(warn).toHaveBeenCalledTimes(1);
    vi.stubEnv("NODE_ENV", "production");
    warnUnknown("colour", "teal");
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe("message states", () => {
  it("has a label for a state this build doesn't know", () => {
    expect(goneLabel("deleted")).toBe("Message deleted");
    expect(goneLabel("expired")).toBe("Message unavailable");
    const m = { id: "m", conversationId: "c", senderId: "me", body: null, createdAt: "2026-12-21T10:00:00Z", state: "expired" as never };
    expect(previewOf(m, "me")).toBe("Message unavailable");
  });
});

describe("readableDoc", () => {
  it("returns a document it knows as it is", () => {
    expect(readableDoc(EDITOR_SAMPLE_DOC, NOTICE)).toBe(EDITOR_SAMPLE_DOC);
    expect(hasUnknownRichText(EDITOR_SAMPLE_DOC)).toBe(false);
    expect(hasUnknownRichText(null)).toBe(false);
  });

  it("drops an unknown mark and keeps the text and its other marks", () => {
    expect(read(p(text("a", "bold", "highlight"), text("b", "highlight")))).toEqual([p(text("a", "bold"), text("b"))]);
  });

  it("shows the text inside an unknown block, with spoilers still hidden", () => {
    expect(read({ type: "callout", content: [text("The end: "), text("they win", "spoiler")] })).toEqual([
      p(text("The end: "), text("they win", "spoiler")),
    ]);
    expect(read({ type: "details", content: [{ type: "summary", content: [text("More")] }, p(text("Inside"))] })).toEqual([
      p(text("More")),
      p(text("Inside")),
    ]);
  });

  it("puts the notice where there is nothing to read", () => {
    expect(read(p(text("Vote:")), { type: "poll", attrs: { id: "1" } })).toEqual([p(text("Vote:")), notice]);
  });

  it("looks inside lists, quotes, tables and lines", () => {
    const item = (...content: unknown[]) => ({ type: "listItem", content });
    expect(read({ type: "bulletList", content: [item(p(text("a"))), { type: "taskItem", content: [p(text("b"))] }] })).toEqual([
      { type: "bulletList", content: [item(p(text("a"))), item(p(text("b")))] },
    ]);
    expect(read({ type: "blockquote", content: [{ type: "poll" }] })).toEqual([{ type: "blockquote", content: [notice] }]);
    const cell = (type: string, t: string) => ({ type, content: [p(text(t))] });
    expect(read({ type: "table", content: [{ type: "tableRow", content: [cell("tableHeader", "h"), cell("sumCell", "3")] }] })).toEqual([
      { type: "table", content: [{ type: "tableRow", content: [cell("tableHeader", "h"), cell("tableCell", "3")] }] },
    ]);
    expect(read(p(text("Hi "), { type: "mention", content: [text("@ada")] }))).toEqual([p(text("Hi "), text("@ada"))]);
  });

  it("says when editing would lose something, wherever it is", () => {
    expect(hasUnknownRichText(doc(p(text("a", "highlight"))))).toBe(true);
    expect(hasUnknownRichText(doc({ type: "blockquote", content: [{ type: "poll" }] }))).toBe(true);
  });
});
