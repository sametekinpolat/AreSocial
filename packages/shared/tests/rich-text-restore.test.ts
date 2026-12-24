import { describe, expect, it } from "vitest";
import { sanitizeRichText, type RichTextBlock, type RichTextDoc, type RichTextInline, type RichTextMark } from "../src/rich-text/schema";
import { toCommentDoc } from "../src/rich-text/comment";
import { tidyDoc } from "../src/rich-text/tidy";
import { docToEditorHtml, editorHtmlToBlocks, readEditor, splitForEditor, type EditorPart } from "../src/rich-text/editor";

/**
 * Editing a web post in the app (#434): what the author didn't touch is saved
 * exactly as it was, apart from blank space nobody needs (#443), and no
 * words are lost.
 */

const t = (text: string, ...marks: RichTextMark[]): RichTextInline => (marks.length ? { type: "text", text, marks } : { type: "text", text });
const br: RichTextInline = { type: "hardBreak" };
const p = (...content: (RichTextInline | string)[]): RichTextBlock =>
  content.length ? { type: "paragraph", content: content.map((c) => (typeof c === "string" ? t(c) : c)) } : { type: "paragraph" };
const h = (...content: RichTextInline[]): RichTextBlock => ({ type: "heading", attrs: { level: 2 }, content });
type Item = RichTextBlock | string | RichTextBlock[];
const items = (list: Item[]) =>
  list.map((i) => ({ type: "listItem" as const, content: typeof i === "string" ? [p(i)] : Array.isArray(i) ? i : [i] }));
const ul = (...list: Item[]): RichTextBlock => ({ type: "bulletList", content: items(list) });
const ol = (start: number, ...list: Item[]): RichTextBlock => ({ type: "orderedList", attrs: { start }, content: items(list) });
const quote = (...content: RichTextBlock[]): RichTextBlock => ({ type: "blockquote", content });
const code = (language: string | null, text: string): RichTextBlock => ({ type: "codeBlock", attrs: { language }, content: [{ type: "text", text }] });
const table = (...cells: string[]): RichTextBlock => ({
  type: "table",
  content: [{ type: "tableRow", content: cells.map((c) => ({ type: "tableCell", content: [p(c)] })) }],
});
const doc = (...content: RichTextBlock[]): RichTextDoc => ({ type: "doc", content });
const tidy = (blocks: RichTextBlock[]) => tidyDoc(doc(...blocks)).content;
const link: RichTextMark = { type: "link", attrs: { href: "https://a.io/x" } };

/** Everything the web can write that the field can't hold, or holds differently. */
const STRUCTURES: Record<string, RichTextBlock[]> = {
  "a numbered list that starts at 3": [ol(3, "three", "four")],
  "nested lists": [ul([p("outer"), ol(1, "inner one", "inner two")], "last")],
  "a second paragraph in an item": [ul([p("first"), p("second")])],
  "a line break in an item": [ul(p("one", br, "two"))],
  "a line break in a paragraph": [p("one", br, "two")],
  "line breaks in a row, and at the end": [p("one", br, br, "two", br)],
  "a code block's language": [code("ts", "const a = 1;\nconst b = 2;")],
  "indented code": [code("py", "def f():\n    if x:\n\n        return  1")],
  "code in a list": [ul([p("run"), code("sh", "npm test\nnpm start")])],
  "code in a quote": [quote(code("sh", "npm test"))],
  "a list in a quote": [quote(p("they said"), ul("a", "b"))],
  "a heading in a quote": [quote(h(t("Title")), p("text"))],
  "a quote in a quote": [quote(p("outer"), quote(p("inner")))],
  "bold and a link in a heading": [h(t("Big ", { type: "bold" }), t("news", link))],
  "a line break in a heading": [h(t("one"), br, t("two"))],
  "marks in another order": [p(t("both", { type: "bold" }, link, { type: "italic" }))],
  "a spoiler in superscript": [p("x", t("2", { type: "spoiler" }, { type: "superscript" }))],
  "neighbouring text with the same marks": [p("a", "b", t("c", { type: "bold" }), t("d", { type: "bold" }))],
  "repeated, leading and trailing spaces": [p("  a   b ")],
  "empty lines, also at both ends": [p(), p("a"), p(), p(), p("b"), p()],
  "empty items, quotes lines and code": [ul(p(), "a"), quote(p(), p("q"), p()), { type: "codeBlock", attrs: { language: "ts" } }],
  "lists in a row": [ol(1, "a", "b"), ol(5, "c"), ul("d"), ul("e")],
  "quotes and code blocks in a row": [quote(p("a")), quote(p("b")), code("ts", "a"), code("js", "b")],
  "tables": [table("a", "b"), table("c"), p("after")],
  "a table in a quote": [quote(p("before"), table("cell"))],
  "a table in a list": [ul([p("before"), table("cell")])],
  "a table deep inside": [quote(ul([quote(table("cell"))]))],
};

/* ── The native fields ────────────────────────────────────────────────── */

/** The field's HTML for these blocks, the way each platform rewrites it. */
type Field = (html: string) => string;

/** Joins neighbouring blocks of the given kinds, as the field shows them as one. */
function joining(kinds: string[]): Field {
  return (html) => {
    const out: RichTextBlock[] = [];
    for (const b of editorHtmlToBlocks(html)) {
      const last = out[out.length - 1];
      if (last?.type !== b.type || !kinds.includes(b.type)) out.push(structuredClone(b));
      else if (b.type === "codeBlock" && last.type === "codeBlock") {
        last.content = [{ type: "text", text: [last, b].map((c) => (c.content ?? []).map((n) => n.text).join("")).join("\n") }];
      } else (last as { content: unknown[] }).content.push(...(b as { content: unknown[] }).content);
    }
    return docToEditorHtml(out);
  };
}
const FIELDS: Record<string, Field> = {
  "as written": (html) => html,
  // Lists join, styles come in another order, emoji as entities.
  Android: (html) =>
    joining(["bulletList", "orderedList"])(html)
      .replace(/<b><i>([^<]*)<\/i><\/b>/g, "<i><b>$1</b></i>")
      .replace(/[\u{10000}-\u{10FFFF}]/gu, (c) => `&#${c.codePointAt(0)};`),
  iOS: joining(["bulletList", "orderedList", "blockquote", "codeBlock"]),
  "a field that drops empty lines": (html) => html.replace(/^<br>\n/gm, ""),
};

/** Opens a post in a field, changes its HTML, and saves. `ready`: the field reported its own form first. */
function edit(content: RichTextBlock[], change: (html: string, part: number) => string = (x) => x, field: Field = (x) => x, ready = true) {
  let i = 0;
  const parts = splitForEditor(doc(...content)).map((part): EditorPart => {
    if (part.kind !== "html") return part;
    const opened = field(part.html);
    return { ...part, html: change(opened, i++), ...(ready ? { opened } : {}) };
  });
  const read = readEditor(parts);
  expect(read.error).toBeNull();
  return { blocks: read.content?.content ?? [], simplified: read.simplified, content: read.content };
}
/** Replaces text that must be there. */
const swap = (from: string, to: string) => (html: string) => {
  expect(html).toContain(from);
  return html.replace(from, to);
};

/* ── Tests ────────────────────────────────────────────────────────────── */

describe("saving without touching the body", () => {
  describe.each(Object.entries(FIELDS))("%s", (_name, field) => {
    it.each(Object.entries(STRUCTURES))("keeps %s", (_what, blocks) => {
      const content = [p("start"), ...blocks, p("end")];
      expect(sanitizeRichText(doc(...content))).toEqual(doc(...tidy(content))); // the web can save it
      for (const c of [content, blocks]) expect(edit(c, undefined, field)).toMatchObject({ blocks: tidy(c), simplified: false });
    });
  });

  it.each(["as written", "Android", "iOS"])("keeps everything before the field reported its own form (%s)", (name) => {
    const all = Object.values(STRUCTURES).flat();
    expect(edit(all, undefined, FIELDS[name], false)).toMatchObject({ blocks: tidy(all), simplified: false });
  });

  it("keeps comments", () => {
    const content = toCommentDoc(tidyDoc(doc(...Object.values(STRUCTURES).flat())));
    expect(edit(content.content).content).toEqual(content);
  });

  it("counts the text that will be sent, not the field's longer form", () => {
    expect(readEditor(splitForEditor(doc(p("a", br, "b")))).length).toBe(3);
  });
});

describe("editing one part", () => {
  const all = Object.values(STRUCTURES).flat().filter((b) => JSON.stringify(b).includes('"text"'));

  describe.each(Object.entries(FIELDS))("%s", (_name, field) => {
    it.each(Object.entries(STRUCTURES))("before, after and between, keeps %s", (_what, blocks) => {
      const content = [p("typo one"), ...blocks, p("typo two"), ...blocks, p("typo three")];
      const all3 = (html: string) => html.replace("typo one", "fixed one").replace("typo two", "fixed two").replace("typo three", "fixed three");
      expect(edit(content, all3, field)).toMatchObject({
        blocks: tidy([p("fixed one"), ...blocks, p("fixed two"), ...blocks, p("fixed three")]),
        simplified: false,
      });
    });
  });

  it("keeps the rest when parts are added and deleted", () => {
    const content = [p("gone"), ...all, p("x"), ...all];
    const change = (html: string) => html.replace("<p>gone</p>\n", "").replace("<p>x</p>", "<p>x</p>\n<p>new</p>\n<ul>\n<li>new item</li>\n</ul>");
    const { blocks, simplified } = edit(content, change);
    expect(blocks).toEqual(tidy([...all, p("x"), p("new"), ul("new item"), ...all]));
    expect(simplified).toBe(false);
  });

  it("keeps a neighbouring list the field shows as one with the edited list", () => {
    const { blocks } = edit([ol(3, "a", "b"), ol(8, "c", "d")], swap("<li>c</li>", "<li>changed</li>"), FIELDS.Android);
    expect(blocks).toEqual([ol(3, "a", "b"), ol(8, "changed", "d")]);
  });

  it("keeps identical blocks, whichever was edited", () => {
    const list = ul([p("a"), ul("b")]);
    const { blocks } = edit([list, p("x"), list], (html) => html.replace(/<li>b<\/li>\n<\/ul>\n<\/html>$/, "<li>b!</li>\n</ul>\n</html>"));
    expect(blocks).toEqual([list, p("x"), ul("a", "b!")]);
  });
});

describe("the part that was edited", () => {
  it("keeps a list's start number: an item changed, added at the end, or removed", () => {
    const list = [ol(3, "a", "b")];
    expect(edit(list, swap("<li>a</li>", "<li>a!</li>")).blocks).toEqual([ol(3, "a!", "b")]);
    expect(edit(list, swap("<li>b</li>", "<li>b</li>\n<li>c</li>")).blocks).toEqual([ol(3, "a", "b", "c")]);
    expect(edit(list, swap("<li>a</li>\n", "")).blocks).toEqual([ol(3, "b")]);
    expect(edit([ol(3, "a")], swap("<li>a</li>", "<li>z</li>")).blocks).toEqual([ol(3, "z")]);
  });

  it("doesn't give a new list the number of one that is still there", () => {
    const { blocks } = edit([p("x"), ol(3, "a", "b")], (html) => html.replace("<p>x</p>", "<ol>\n<li>new</li>\n</ol>\n<p>x</p>").replace("<li>b</li>", "<li>b!</li>"));
    expect(blocks).toEqual([ol(1, "new"), p("x"), ol(3, "a", "b!")]);
  });

  it("keeps a code block's language and indentation", () => {
    expect(edit([code("py", "def f():\n    return 1")], swap("return 1", "return 2"))).toMatchObject({
      blocks: [code("py", "def f():\n    return 2")],
      simplified: false,
    });
  });

  it("joins lists when the line between them is deleted", () => {
    const { blocks } = edit([ol(3, "a"), p("x"), ol(1, "b")], () => "<html>\n<ol>\n<li>a</li>\n<li>b</li>\n</ol>\n</html>");
    expect(blocks).toEqual([ol(3, "a", "b")]);
  });

  it("joins a line turned into an item to its list", () => {
    const { blocks } = edit([ol(3, "a"), p("b")], () => "<html>\n<ol>\n<li>a</li>\n<li>b</li>\n</ol>\n</html>");
    expect(blocks).toEqual([ol(3, "a", "b")]);
  });

  it("saves a change of formatting alone", () => {
    expect(edit([p("a word")], swap("word", "<b>word</b>")).blocks).toEqual([p("a ", t("word", { type: "bold" }))]);
  });

  it("falls back to its own form when something was typed before the field reported", () => {
    const parts = splitForEditor(doc(ol(3, "a"), p("b"))).map((x): EditorPart => (x.kind === "html" ? { ...x, html: x.html.replace("b", "bc"), opened: x.html.replace("b", "bc") } : x));
    expect(readEditor(parts).content).toEqual(doc(ol(3, "a"), p("bc")));
  });

  it("empties the body when everything is deleted", () => {
    expect(edit([ul("a"), p("b")], () => "<html>\n<p></p>\n</html>").content).toBeNull();
  });
});

describe("the notice", () => {
  const nested = ul([p("outer"), ul("inner")]);

  it.each([
    ["a nested list", nested, "inner"],
    ["a list in a quote", quote(ul("inner")), "inner"],
    ["a line break in an item", ul(p("one", br, "two")), "two"],
    ["formatting in a heading", h(t("Big", { type: "bold" })), "Big"],
  ])("shows when an edit simplifies %s", (_what, block, word) => {
    expect(edit([block as RichTextBlock, p("x")], swap(word as string, "changed")).simplified).toBe(true);
  });

  it("stays away when nothing is lost", () => {
    expect(edit([nested, p("x")], swap("x", "y")).simplified).toBe(false);
    expect(edit([p("one", br, "two")], swap("two", "2")).simplified).toBe(false);
    expect(edit([ol(3, "a")], swap("a", "b")).simplified).toBe(false);
    expect(edit([code("ts", "a")], swap("a", "b")).simplified).toBe(false);
    // Deleting it isn't simplifying it.
    expect(edit([p("x"), nested], () => "<html>\n<p>x!</p>\n</html>").simplified).toBe(false);
  });
});

describe("any document, any edit", () => {
  /** A small seeded generator, so a failure repeats. */
  function random(seed: number) {
    let s = seed;
    const next = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    return { int: (n: number) => Math.floor(next() * n), chance: (x: number) => next() < x };
  }
  type Random = ReturnType<typeof random>;
  let word = 0;
  const text = (r: Random) => (r.chance(0.15) ? "same" : `w${word++}`);
  function block(r: Random, depth: number): RichTextBlock {
    const inside = () => Array.from({ length: 1 + r.int(2) }, () => block(r, depth + 1));
    switch (r.int(depth > 2 ? 3 : 8)) {
      case 0:
        return p(text(r), ...(r.chance(0.3) ? [br, text(r)] : []), ...(r.chance(0.3) ? [t(text(r), { type: "bold" }, link)] : []));
      case 1:
        return r.chance(0.4) ? p() : h(t(text(r)));
      case 2:
        return code(r.chance(0.5) ? "ts" : null, `${text(r)}\n  ${text(r)}`);
      case 3:
      case 4:
        return ol(1 + r.int(4), ...Array.from({ length: 1 + r.int(3) }, () => (r.chance(0.3) ? [p(text(r)), ...inside()] : text(r))));
      case 5:
        return ul(...Array.from({ length: 1 + r.int(3) }, () => (r.chance(0.3) ? [p(text(r)), ...inside()] : text(r))));
      case 6:
        return quote(...inside());
      default:
        return table(text(r), text(r));
    }
  }
  const words = (value: unknown): string[] => [...(JSON.stringify(value).match(/\b(?:w\d+|same|edited)\b/g) ?? [])].sort();

  it("loses no words and changes no other block", () => {
    for (let seed = 1; seed <= 400; seed++) {
      const r = random(seed);
      const content = Array.from({ length: 1 + r.int(7) }, () => block(r, 0));
      if (!words(content).length) continue;
      for (const [name, field] of Object.entries(FIELDS)) {
        const where = `seed ${seed}, ${name}`;
        expect(edit(content, undefined, field).blocks, where).toEqual(tidy(content));

        // Change one word that appears once: only its block may differ.
        const unique = words(content).filter((w) => w !== "same");
        const target = unique[r.int(unique.length)];
        if (!target) continue;
        const { blocks } = edit(content, (html) => html.replace(new RegExp(`\\b${target}\\b`), "edited"), field);
        const inTable = !words(blocks).includes("edited");
        expect(words(blocks), where).toEqual(inTable ? words(content) : [...words(content).filter((w) => w !== target), "edited"].sort());
        const others = tidy(content).filter((b) => !words(b).includes(target));
        const saved = blocks.map((b) => JSON.stringify(b));
        for (const b of others) expect(saved, where).toContain(JSON.stringify(b));
      }
    }
  });
});
