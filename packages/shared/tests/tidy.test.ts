import { describe, expect, it } from "vitest";
import { EDITOR_SAMPLE_DOC } from "../src/rich-text/editor";
import { toPlainText } from "../src/rich-text/plain-text";
import type { RichTextDoc } from "../src/rich-text/schema";
import { tidyDoc } from "../src/rich-text/tidy";

/** Blank space nobody needs (#443). */

type Node = Record<string, unknown>;
const t = (text: string, ...marks: string[]): Node => ({ type: "text", text, ...(marks.length ? { marks: marks.map((type) => ({ type })) } : {}) });
const br: Node = { type: "hardBreak" };
const p = (...content: (Node | string)[]): Node =>
  content.length ? { type: "paragraph", content: content.map((c) => (typeof c === "string" ? t(c) : c)) } : { type: "paragraph" };
const h = (...content: Node[]): Node => ({ type: "heading", attrs: { level: 2 }, content });
const code = (text?: string, language: string | null = null): Node => ({ type: "codeBlock", attrs: { language }, ...(text ? { content: [t(text)] } : {}) });
const quote = (...content: Node[]): Node => ({ type: "blockquote", content });
const item = (...content: Node[]): Node => ({ type: "listItem", content });
const ul = (...content: Node[]): Node => ({ type: "bulletList", content });
const cell = (...content: Node[]): Node => ({ type: "tableCell", content });
const table = (...rows: Node[][]): Node => ({ type: "table", content: rows.map((content) => ({ type: "tableRow", content })) });
const poll: Node = { type: "poll", attrs: { id: "1" } };

const tidy = (...content: Node[]) => tidyDoc({ type: "doc", content } as unknown as RichTextDoc).content as unknown as Node[];

const CASES: Record<string, [before: Node[], after: Node[]]> = {
  "blocks without text": [
    [p("a"), code(), code(" \n\t\n"), quote(p()), quote(quote(p(" ")), code("\n")), h(), h(t(" ")), table([cell(p()), cell(p())]), p("b")],
    [p("a"), p("b")],
  ],
  "a quote around a list without text": [[quote(ul(item(p()))), p("a")], [p("a")]],
  "blank lines around code": [[code("\n \n    if x:\n        y\n\n \n", "py")], [code("    if x:\n        y", "py")]],
  "many blank lines inside code": [[code("a\n\n\n\n\n  b\n\nc")], [code("a\n\n\n  b\n\nc")]],
  "code in several pieces": [[{ ...code(), content: [t("a\n"), t("\n\n"), t("\n\nb")] }], [code("a\n\n\nb")]],
  "Windows line endings in code": [[code("\r\na\r\n\r\nb\r\n")], [code("a\n\nb")]],
  "spaces and breaks around a paragraph": [[p(br, "  ", br, " a ", t("b ", "bold"), " ", br, br)], [p("a ", t("b", "bold"))]],
  "blank space around a heading": [[h(t("  Title "), br)], [h(t("Title"))]],
  "many breaks in a row": [[p("a", br, br, " ", br, br, "b", br, "c")], [p("a", br, br, " ", "b", br, "c")]],
  "newlines in text, counted with the breaks": [[p("a\n\n\n\nb\nc"), p("a\n", br, "\nb")], [p("a\n\nb\nc"), p("a\n", br, "b")]],
  "many spaces in a row": [[p(`a${" ".repeat(50)}b  c${"\u00a0".repeat(50)}d`)], [p("a    b  c\u00a0\u00a0\u00a0\u00a0d")]],
  "empty paragraphs": [[p(), p(" "), p("a"), p(), p(br), p(), p("b"), p(), p()], [p("a"), p(), p("b")]],
  "empty paragraphs around a dropped block": [[p("a"), p(), code(), p(), p("b")], [p("a"), p(), p("b")]],
  "empty paragraphs in quotes, items and cells": [
    [quote(p(), p("q"), p()), ul(item(p(), p("i"), p())), table([cell(p(), p("c"), p())])],
    [quote(p("q")), ul(item(p("i"))), table([cell(p("c"))])],
  ],
  "code inside a cell": [[table([cell(code("\n\na\n\n\n\n\nb\n"))])], [table([cell(code("a\n\n\nb"))])]],
  "empty items and cells stay": [
    [ul(item(p("a")), item(p(), p()), item(code())), table([cell(p("x")), cell(quote(p()))], [cell(p()), cell(p())])],
    [ul(item(p("a")), item(p()), item(p())), table([cell(p("x")), cell(p())], [cell(p()), cell(p())])],
  ],
  "an item with only a nested list keeps the paragraph editors need": [[ul(item(p(), p(), ul(item(p("a")))))], [ul(item(p(), ul(item(p("a")))))]],
  "nodes this build doesn't know (#444)": [
    [p(), poll, p(), quote(poll), table([cell(poll)]), p(" ", { type: "gif" }, " ")],
    [poll, p(), quote(poll), table([cell(poll)]), p({ type: "gif" })],
  ],
  "nothing but blank space": [[p(), code("\n"), p(br)], []],
};

describe("tidyDoc", () => {
  it.each(Object.entries(CASES))("%s", (_name, [before, after]) => {
    expect(tidy(...before)).toEqual(after);
    expect(tidy(...after), "twice").toEqual(after);
  });

  it("leaves a normal post as it is", () => {
    expect(tidyDoc(EDITOR_SAMPLE_DOC)).toEqual(EDITOR_SAMPLE_DOC);
  });

  it("doesn't change the document it was given", () => {
    const doc = { type: "doc", content: [p(" a "), code("\n\nb"), p()] } as unknown as RichTextDoc;
    const before = structuredClone(doc);
    tidyDoc(doc);
    expect(doc).toEqual(before);
  });

  it("keeps every word, and does nothing the second time, for any document", () => {
    let s = 7;
    const int = (n: number) => (s = (s * 1103515245 + 12345) & 0x7fffffff) % n;
    const some = <T,>(make: () => T) => Array.from({ length: 1 + int(4) }, make);
    const SPACE = ["", " ", "\n", "\r\n", "\r", "\t", "\u00a0", "\n\n\n", "      ", " \n \n \n"];
    let word = 0;
    const text = () => some(() => SPACE[int(SPACE.length)] + (int(3) ? "" : `w${word++}`)).join("") || " ";
    const inline = () => some(() => (int(3) ? t(text(), ...(int(2) ? ["bold"] : [])) : br));
    const block = (depth: number): Node => {
      const inside = () => some(() => block(depth + 1));
      switch (int(depth > 2 ? 4 : 7)) {
        case 0:
          return p();
        case 1:
          return p(...inline());
        case 2:
          return h(...inline());
        case 3:
          return code(text());
        case 4:
          return ul(...some(() => item(...inside())));
        case 5:
          return quote(...inside());
        default:
          return table(some(() => cell(...inside())));
      }
    };
    const words = (nodes: Node[]) => JSON.stringify(nodes).match(/w\d+/g) ?? [];
    for (let i = 0; i < 2000; i++) {
      const before = some(() => block(0));
      const once = tidy(...before);
      expect(words(once)).toEqual(words(before));
      expect(tidy(...once)).toEqual(once);
      // Search and previews read the same words.
      expect(toPlainText({ type: "doc", content: once } as unknown as RichTextDoc).match(/w\d+/g) ?? []).toEqual(words(before));
    }
  });
});
