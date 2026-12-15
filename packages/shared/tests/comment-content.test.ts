import { describe, expect, it } from "vitest";
import { commentDoc, toCommentDoc } from "../src/rich-text/comment";
import type { RichTextDoc } from "../src/rich-text/schema";
import { COMMENT_LIMITS, CommentBodySchema } from "../src/validations/post";

const text = (t: string, marks?: { type: string }[]) => (marks ? { type: "text", text: t, marks } : { type: "text", text: t });
const p = (...content: object[]) => ({ type: "paragraph", content });
const doc = (...content: object[]) => ({ type: "doc", content });

describe("toCommentDoc (#156)", () => {
  it("keeps the comment formatting", () => {
    const input = doc(
      p(text("b", [{ type: "bold" }]), text("i", [{ type: "italic" }]), text("s", [{ type: "strike" }]), text("c", [{ type: "code" }]), text("x", [{ type: "spoiler" }])),
      { type: "codeBlock", attrs: { language: "ts" }, content: [text("let a = 1")] },
      { type: "bulletList", content: [{ type: "listItem", content: [p(text("one"))] }] },
      { type: "orderedList", attrs: { start: 3 }, content: [{ type: "listItem", content: [p(text("three"))] }] },
      { type: "blockquote", content: [p(text("quoted"))] }
    ) as RichTextDoc;
    expect(toCommentDoc(input)).toEqual(input);
  });

  it("turns headings into paragraphs, tables into lines, and drops superscript", () => {
    const input = doc(
      { type: "heading", attrs: { level: 2 }, content: [text("Title")] },
      p(text("x"), text("2", [{ type: "superscript" }, { type: "bold" }])),
      {
        type: "table",
        content: [
          { type: "tableRow", content: [{ type: "tableHeader", content: [p(text("a"))] }, { type: "tableCell", content: [p(text("b"))] }] },
        ],
      }
    ) as RichTextDoc;
    expect(toCommentDoc(input)).toEqual(doc(p(text("Title")), p(text("x"), text("2", [{ type: "bold" }])), p(text("a · b"))));
  });
});

describe("commentDoc", () => {
  it("prefers the document and falls back to the Markdown body of older comments", () => {
    const content = doc(p(text("new"))) as RichTextDoc;
    expect(commentDoc({ content, body: "ignored" })).toBe(content);
    expect(commentDoc({ content: null, body: "**old**" })).toEqual(doc(p(text("old", [{ type: "bold" }]))));
  });
});

describe("CommentBodySchema (#156)", () => {
  it("sanitises content to the comment subset and derives plain text", () => {
    const out = CommentBodySchema.parse({
      content: doc({ type: "heading", attrs: { level: 2 }, content: [text("Hi")] }, p(text("see example.com"))),
    });
    expect(out.content.content[0]).toEqual(p(text("Hi")));
    // Bare URLs become links, like posts.
    expect(JSON.stringify(out.content)).toContain("https://example.com");
    expect(out.body).toBe("Hi\n\nsee example.com");
  });

  it("accepts content sent as a JSON string", () => {
    expect(CommentBodySchema.parse({ content: JSON.stringify(doc(p(text("hey")))) }).body).toBe("hey");
  });

  it("converts Markdown from older clients", () => {
    const out = CommentBodySchema.parse({ body: "  **hi** [there](javascript:alert(1))  " });
    expect(out.body).toBe("hi there");
    expect(out.content).toEqual(doc(p(text("hi", [{ type: "bold" }]), text(" "), text("there"))));
  });

  it("counts the limit on plain text, not on formatting or link addresses", () => {
    const max = COMMENT_LIMITS.bodyMax;
    const link = [{ type: "link", attrs: { href: `https://example.com/${"x".repeat(500)}` } }];
    expect(CommentBodySchema.safeParse({ content: doc(p(text("a".repeat(max), link))) }).success).toBe(true);
    const tooLong = CommentBodySchema.safeParse({ content: doc(p(text("a".repeat(max + 1)))) });
    expect(tooLong.success).toBe(false);
    expect(tooLong.error?.issues[0]).toMatchObject({ path: ["content"], message: `Comments can be at most ${max} characters.` });
  });

  it("rejects empty comments and invalid documents", () => {
    expect(CommentBodySchema.safeParse({ content: doc(p(text("   "))) }).error?.issues[0].message).toBe("Comment cannot be empty.");
    expect(CommentBodySchema.safeParse({}).success).toBe(false);
    expect(CommentBodySchema.safeParse({ content: { type: "nope" } }).error?.issues[0].message).toBe("Comment is not valid.");
  });
});
