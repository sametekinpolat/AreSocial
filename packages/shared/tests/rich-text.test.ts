import { describe, expect, it } from "vitest";
import {
  RICH_TEXT_LIMITS,
  RichTextError,
  isRichTextEmpty,
  isSafeHref,
  normalizeHref,
  sanitizeRichText,
  type RichTextDoc,
} from "../src/rich-text/schema";
import { fromPlainText, toPlainText, toPreviewText } from "../src/rich-text/plain-text";
import { autolinkDoc } from "../src/rich-text/autolink";

const text = (t: string, marks?: unknown[]) => ({ type: "text", text: t, ...(marks ? { marks } : {}) });
const para = (...content: unknown[]) => ({ type: "paragraph", content });
const doc = (...content: unknown[]) => ({ type: "doc", content });

describe("isSafeHref / normalizeHref", () => {
  it("accepts only http(s) URLs", () => {
    expect(isSafeHref("https://example.com/a?b=1")).toBe(true);
    expect(isSafeHref("http://example.com")).toBe(true);
    expect(isSafeHref("javascript:alert(1)")).toBe(false);
    expect(isSafeHref("data:text/html,hi")).toBe(false);
    expect(isSafeHref("/relative")).toBe(false);
    expect(isSafeHref("https://" + "a".repeat(RICH_TEXT_LIMITS.maxLinkLength))).toBe(false);
  });

  it("adds https to bare domains and rejects other schemes", () => {
    expect(normalizeHref("  example.com/path ")).toBe("https://example.com/path");
    expect(normalizeHref("http://example.com")).toBe("http://example.com");
    expect(normalizeHref("javascript:alert(1)")).toBeNull();
    expect(normalizeHref("")).toBeNull();
  });
});

describe("sanitizeRichText", () => {
  it("returns null for empty input and empty documents", () => {
    expect(sanitizeRichText(null)).toBeNull();
    expect(sanitizeRichText(undefined)).toBeNull();
    expect(sanitizeRichText(doc(para(), para(text("   "))))).toBeNull();
  });

  it("rejects things that are not documents", () => {
    expect(() => sanitizeRichText({ type: "paragraph" })).toThrow(RichTextError);
    expect(() => sanitizeRichText("hello")).toThrow(RichTextError);
    expect(() => sanitizeRichText([])).toThrow(RichTextError);
  });

  it("keeps allowed structure and drops unknown nodes, marks and attributes", () => {
    const input = doc(
      para(text("hi", [{ type: "bold" }, { type: "underline" }, { type: "bold" }]), text("!", [{ type: "spoiler", attrs: { x: 1 } }])),
      { type: "image", attrs: { src: "https://x/y.png" } },
      { type: "horizontalRule" },
      { type: "heading", attrs: { level: 1, onclick: "x" }, content: [text("Title")] },
      { type: "paragraph", attrs: { style: "color:red" }, content: [text("x")], extra: true }
    );
    expect(sanitizeRichText(input)).toEqual({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "hi", marks: [{ type: "bold" }] }, { type: "text", text: "!", marks: [{ type: "spoiler" }] }] },
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Title" }] },
        { type: "paragraph", content: [{ type: "text", text: "x" }] },
      ],
    });
  });

  it("drops unsafe links but keeps their text", () => {
    const out = sanitizeRichText(
      doc(
        para(
          text("bad", [{ type: "link", attrs: { href: "javascript:alert(1)" } }]),
          text("good", [{ type: "link", attrs: { href: "https://example.com", target: "_self", class: "x" } }])
        )
      )
    );
    expect(out?.content[0]).toEqual({
      type: "paragraph",
      content: [
        { type: "text", text: "bad" },
        { type: "text", text: "good", marks: [{ type: "link", attrs: { href: "https://example.com" } }] },
      ],
    });
  });

  it("strips marks and line breaks inside code blocks, and checks the language", () => {
    const out = sanitizeRichText(
      doc({ type: "codeBlock", attrs: { language: "js<script>" }, content: [text("a = 1", [{ type: "bold" }]), { type: "hardBreak" }] })
    );
    expect(out?.content[0]).toEqual({ type: "codeBlock", attrs: { language: null }, content: [{ type: "text", text: "a = 1" }] });
  });

  it("keeps lists, quotes and tables", () => {
    const input = doc(
      { type: "orderedList", attrs: { start: 3 }, content: [{ type: "listItem", content: [para(text("three"))] }] },
      { type: "bulletList", content: [{ type: "listItem", content: [] }, { type: "nope" }] },
      { type: "blockquote", content: [para(text("q"))] },
      {
        type: "table",
        content: [
          { type: "tableRow", content: [{ type: "tableHeader", attrs: { colspan: 9 }, content: [para(text("H"))] }] },
          { type: "tableRow", content: [{ type: "tableCell", content: [para(text("C"))] }] },
        ],
      }
    );
    const out = sanitizeRichText(input)!;
    expect(out.content.map((b) => b.type)).toEqual(["orderedList", "bulletList", "blockquote", "table"]);
    expect(out.content[0]).toMatchObject({ attrs: { start: 3 } });
    // An empty list item becomes an empty paragraph so the list stays valid.
    expect(out.content[1]).toEqual({ type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph" }] }] });
    expect(out.content[3]).toEqual({
      type: "table",
      content: [
        { type: "tableRow", content: [{ type: "tableHeader", content: [{ type: "paragraph", content: [{ type: "text", text: "H" }] }] }] },
        { type: "tableRow", content: [{ type: "tableCell", content: [{ type: "paragraph", content: [{ type: "text", text: "C" }] }] }] },
      ],
    });
  });

  it("enforces table, node and depth limits", () => {
    const cell = { type: "tableCell", content: [para(text("x"))] };
    const wide = doc({ type: "table", content: [{ type: "tableRow", content: Array(RICH_TEXT_LIMITS.maxTableCols + 1).fill(cell) }] });
    expect(() => sanitizeRichText(wide)).toThrow(/columns/);

    const tall = doc({ type: "table", content: Array(RICH_TEXT_LIMITS.maxTableRows + 1).fill({ type: "tableRow", content: [cell] }) });
    expect(() => sanitizeRichText(tall)).toThrow(/rows/);

    const huge = doc(...Array(RICH_TEXT_LIMITS.maxNodes).fill(para(text("x"))));
    expect(() => sanitizeRichText(huge)).toThrow(/too long/);

    let deep: unknown = para(text("x"));
    for (let n = 0; n < RICH_TEXT_LIMITS.maxDepth; n++) deep = { type: "blockquote", content: [deep] };
    expect(() => sanitizeRichText(doc(deep))).toThrow(/nested/);
  });
});

describe("isRichTextEmpty", () => {
  it("treats a table as content even without text", () => {
    const t: RichTextDoc = {
      type: "doc",
      content: [{ type: "table", content: [{ type: "tableRow", content: [{ type: "tableCell", content: [{ type: "paragraph" }] }] }] }],
    };
    expect(isRichTextEmpty(t)).toBe(false);
    expect(isRichTextEmpty(null)).toBe(true);
  });
});

describe("toPlainText", () => {
  it("turns structure into simple separators and keeps every word", () => {
    const d = sanitizeRichText(
      doc(
        para(text("Hello "), text("world", [{ type: "bold" }]), { type: "hardBreak" }, text("again")),
        { type: "heading", attrs: { level: 2 }, content: [text("Route")] },
        {
          type: "orderedList",
          attrs: { start: 1 },
          content: [
            { type: "listItem", content: [para(text("one")), { type: "bulletList", content: [{ type: "listItem", content: [para(text("nested"))] }] }] },
            { type: "listItem", content: [para(text("two"))] },
          ],
        },
        { type: "blockquote", content: [para(text("quoted"))] },
        para(text("secret", [{ type: "spoiler" }])),
        { type: "codeBlock", content: [text("a\nb")] },
        {
          type: "table",
          content: [
            { type: "tableRow", content: [{ type: "tableHeader", content: [para(text("A"))] }, { type: "tableHeader", content: [para(text("B"))] }] },
            { type: "tableRow", content: [{ type: "tableCell", content: [para(text("1"))] }, { type: "tableCell", content: [para(text("2"))] }] },
          ],
        }
      )
    );
    expect(toPlainText(d)).toBe(
      ["Hello world\nagain", "Route", "1. one\n  - nested\n2. two", "quoted", "secret", "a\nb", "A\tB\n1\t2"].join("\n\n")
    );
  });

  it("is empty for no document", () => {
    expect(toPlainText(null)).toBe("");
  });
});

describe("toPreviewText (#418)", () => {
  const hidden = (t: string, ...marks: unknown[]) => text(t, [...marks, { type: "spoiler" }]);
  const li = (...content: unknown[]) => ({ type: "listItem", content });
  const preview = (...content: unknown[]) => toPreviewText(sanitizeRichText(doc(...content)));

  it("is null when nothing is hidden", () => {
    expect(toPreviewText(null)).toBeNull();
    expect(preview(para(text("plain "), text("bold", [{ type: "bold" }])))).toBeNull();
  });

  it("replaces only the hidden words", () => {
    expect(preview(para(text("Great film. "), hidden("The captain dies"), text(".")))).toBe("Great film. [spoiler].");
    expect(preview(para(hidden("everything")))).toBe("[spoiler]");
  });

  it("makes one marker of neighbouring pieces, line breaks and links included", () => {
    const link = { type: "link", attrs: { href: "https://example.com" } };
    expect(
      preview(para(text("a "), hidden("b", { type: "bold" }), hidden(" c "), hidden("d", link), { type: "hardBreak" }, hidden("e"), text(" f")))
    ).toBe("a [spoiler] f");
    expect(preview(para(hidden("a"), text(" and "), hidden("b")))).toBe("[spoiler] and [spoiler]");
  });

  it("gives the same text before and after web addresses become links", () => {
    const d = sanitizeRichText(doc(para(hidden("see https://example.com/x now"))))!;
    expect(toPreviewText(autolinkDoc(d))).toBe("[spoiler]");
  });

  it("keeps spaces at the edges, so words don't run together", () => {
    expect(preview(para(text("the"), hidden(" end "), text("is near")))).toBe("the [spoiler] is near");
  });

  it("covers headings, lists, quotes and tables", () => {
    const cell = (type: string, ...content: unknown[]) => ({ type, content: [para(...content)] });
    expect(
      preview(
        { type: "heading", attrs: { level: 2 }, content: [hidden("one")] },
        { type: "bulletList", content: [li(para(text("a "), hidden("two"))), li(para(text("b")))] },
        { type: "blockquote", content: [para(hidden("three"))] },
        {
          type: "table",
          content: [
            { type: "tableRow", content: [cell("tableHeader", text("H")), cell("tableHeader", hidden("four"))] },
            { type: "tableRow", content: [cell("tableCell", hidden("five")), cell("tableCell", text("x"))] },
          ],
        }
      )
    ).toBe("[spoiler]\n\n- a [spoiler]\n- b\n\n[spoiler]\n\nH\t[spoiler]\n[spoiler]\tx");
  });
});

describe("fromPlainText", () => {
  it("makes one paragraph per non-empty line", () => {
    expect(fromPlainText("one\r\n\r\ntwo  \n")).toEqual({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "one" }] },
        { type: "paragraph", content: [{ type: "text", text: "two" }] },
      ],
    });
    expect(fromPlainText("  \n ")).toBeNull();
  });

  it("round-trips through toPlainText", () => {
    expect(toPlainText(fromPlainText("a\nb"))).toBe("a\n\nb");
  });
});

describe("autolinkDoc (#148)", () => {
  const link = (href: string) => ({ type: "link", attrs: { href } });

  it("links a URL at the end of a paragraph, with no space after it", () => {
    const out = autolinkDoc(doc(para(text("Notes: https://example.com/ds-notes"))) as RichTextDoc);
    expect(out.content[0]).toEqual(
      para(text("Notes: "), text("https://example.com/ds-notes", [link("https://example.com/ds-notes")]))
    );
  });

  it("adds https to bare domains and keeps the other marks", () => {
    const out = autolinkDoc(doc(para(text("see www.example.com now", [{ type: "bold" }]))) as RichTextDoc);
    expect(out.content[0]).toEqual(
      para(
        text("see ", [{ type: "bold" }]),
        text("www.example.com", [{ type: "bold" }, link("https://www.example.com")]),
        text(" now", [{ type: "bold" }])
      )
    );
  });

  it("leaves code, existing links, emails and unsafe schemes alone", () => {
    const input = doc(
      para(text("https://a.example", [{ type: "code" }]), text("x", [link("https://b.example")])),
      { type: "codeBlock", attrs: { language: null }, content: [text("https://c.example")] },
      para(text("mail me@example.com or javascript:alert(1)"))
    ) as RichTextDoc;
    expect(autolinkDoc(input)).toEqual(input);
  });

  it("reaches text inside lists and tables", () => {
    const input = doc({
      type: "bulletList",
      content: [{ type: "listItem", content: [para(text("https://example.com"))] }],
    }) as RichTextDoc;
    const item = autolinkDoc(input).content[0] as { content: { content: { content: unknown[] }[] }[] };
    expect(item.content[0].content[0].content[0]).toEqual(text("https://example.com", [link("https://example.com")]));
  });

  /** One paragraph of plain text, as [text, href] pairs. */
  const linked = (...nodes: unknown[]) =>
    (autolinkDoc(doc(para(...nodes)) as RichTextDoc).content[0] as { content: { text: string; marks?: { attrs?: { href: string } }[] }[] }).content.map(
      (n) => [n.text, n.marks?.find((m) => m.attrs)?.attrs?.href]
    );

  it.each([
    ["https://arel.edu.tr", "'ye"],
    ["https://arel.edu.tr", "’de"],
    ["https://arel.edu.tr:8080", "'de"],
    ["https://arel.edu.tr/duyurular", "'da"],
    ["https://arel.edu.tr/duyurular", "’dan."],
  ])("leaves the Turkish ending after %s%s as text (#496)", (url, ending) => {
    expect(linked(text(`Bkz. ${url}${ending} sonra`))).toEqual([["Bkz. ", undefined], [url, url], [`${ending} sonra`, undefined]]);
  });

  it("handles endings on bare names, in brackets and more than once (#496)", () => {
    expect(linked(text("(www.arel.edu.tr'den) github.com’a"))).toEqual([
      ["(", undefined],
      ["www.arel.edu.tr", "https://www.arel.edu.tr"],
      ["'den) ", undefined],
      ["github.com", "https://github.com"],
      ["’a", undefined],
    ]);
  });

  it("keeps a real apostrophe in a path (#496)", () => {
    for (const url of ["https://en.wikipedia.org/wiki/Hawai'i", "https://en.wikipedia.org/wiki/L'un"]) expect(linked(text(url))).toEqual([[url, url]]);
  });

  it("leaves file names and missing spaces alone (#496)", () => {
    const line = "main.py run.sh README.md proje.zip src/main.py çok iyi.de";
    expect(linked(text(line))).toEqual([[line, undefined]]);
  });

  it("takes the ending out of a link that shows its own address (#496)", () => {
    const bold = { type: "bold" };
    expect(autolinkDoc(doc(para(text("https://arel.edu.tr'ye", [bold, link("https://arel.edu.tr'ye")]))) as RichTextDoc).content[0]).toEqual(
      para(text("https://arel.edu.tr", [bold, link("https://arel.edu.tr")]), text("'ye", [bold]))
    );
    expect(linked(text("arel.edu.tr/a'da", [link("https://arel.edu.tr/a'da")]))).toEqual([
      ["arel.edu.tr/a", "https://arel.edu.tr/a"],
      ["'da", undefined],
    ]);
  });

  it("keeps links someone added by hand (#496)", () => {
    const input = doc(para(text("arel.edu.tr'de", [link("https://b.example/x'de")]), text("main.py", [link("https://main.py")]))) as RichTextDoc;
    expect(autolinkDoc(input)).toEqual(input);
  });

  it("stays fast on long text without spaces (#496)", () => {
    const started = performance.now();
    autolinkDoc(doc(para(text(`a.co/${"'da!".repeat(10_000)}x`))) as RichTextDoc);
    expect(performance.now() - started).toBeLessThan(500);
  });
});
