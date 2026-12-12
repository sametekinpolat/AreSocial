import { describe, expect, it } from "vitest";
import { markdownToDoc } from "../src/rich-text/markdown";

describe("markdownToDoc (#178)", () => {
  it("keeps plain text as one paragraph", () => {
    expect(markdownToDoc("Hello there")).toEqual({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Hello there" }] }] });
  });

  it("turns emphasis, strikethrough, code and links into marks", () => {
    const [p] = markdownToDoc("**bold *both*** ~~gone~~ `x` [site](https://aresocial.app)").content;
    expect(p).toEqual({
      type: "paragraph",
      content: [
        { type: "text", text: "bold ", marks: [{ type: "bold" }] },
        { type: "text", text: "both", marks: [{ type: "bold" }, { type: "italic" }] },
        { type: "text", text: " " },
        { type: "text", text: "gone", marks: [{ type: "strike" }] },
        { type: "text", text: " " },
        { type: "text", text: "x", marks: [{ type: "code" }] },
        { type: "text", text: " " },
        { type: "text", text: "site", marks: [{ type: "link", attrs: { href: "https://aresocial.app" } }] },
      ],
    });
  });

  it("links bare web addresses like GFM", () => {
    const [p] = markdownToDoc("see www.example.com").content;
    expect(p).toMatchObject({ content: [{ text: "see " }, { text: "www.example.com", marks: [{ type: "link", attrs: { href: "http://www.example.com" } }] }] });
  });

  it("builds lists, task lists, quotes, code blocks, headings and tables", () => {
    const doc = markdownToDoc(["# Title", "", "- one", "- [x] done", "", "3. three", "", "> quoted", "", "```ts", "let a", "```", "", "| a | b |", "|---|---|", "| 1 | 2 |"].join("\n"));
    expect(doc.content.map((b) => b.type)).toEqual(["heading", "bulletList", "orderedList", "blockquote", "codeBlock", "table"]);
    expect(doc.content[1]).toMatchObject({ content: [{}, { content: [{ content: [{ text: "☑ " }, { text: "done" }] }] }] });
    expect(doc.content[2]).toMatchObject({ attrs: { start: 3 } });
    expect(doc.content[4]).toEqual({ type: "codeBlock", attrs: { language: "ts" }, content: [{ type: "text", text: "let a" }] });
    expect(doc.content[5]).toMatchObject({ content: [{ content: [{ type: "tableHeader" }, { type: "tableHeader" }] }, { content: [{ type: "tableCell" }, { type: "tableCell" }] }] });
  });

  it("shows raw HTML as text and images as their alt text", () => {
    const [html] = markdownToDoc("<b>hi</b>").content;
    expect(html.type === "paragraph" && html.content?.map((t) => (t.type === "text" ? t.text : "")).join("")).toBe("<b>hi</b>");
    expect(markdownToDoc("![a cat](https://x.test/cat.png)").content[0]).toMatchObject({ content: [{ text: "[a cat]" }] });
  });

  it("keeps any link address for the renderer to judge", () => {
    expect(markdownToDoc("[x](javascript:alert(1))").content[0]).toMatchObject({ content: [{ marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] }] });
  });
});
