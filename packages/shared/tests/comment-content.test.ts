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
    expect(commentDoc({ content, body: "ignored" })).toEqual(content);
    expect(commentDoc({ content: null, body: "**old**" })).toEqual(doc(p(text("old", [{ type: "bold" }]))));
  });

  it("removes blank space older comments still hold (#443)", () => {
    const code = { type: "codeBlock", attrs: { language: null }, content: [text("\n\n")] };
    expect(commentDoc({ content: doc(p(text("hi")), code, p()) as RichTextDoc, body: "hi" })).toEqual(doc(p(text("hi"))));
    expect(commentDoc({ content: null, body: "hi\n\n```\n\n\n```\n\n>\n" })).toEqual(doc(p(text("hi"))));
  });

  it("keeps blocks this build doesn't know (#444)", () => {
    const poll = { type: "poll", attrs: { id: 1 } };
    expect(commentDoc({ content: doc(p(), poll, p()) as unknown as RichTextDoc, body: "" })).toEqual(doc(poll));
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

  it("saves and counts comments without blank space (#443)", () => {
    const code = (t: string) => ({ type: "codeBlock", attrs: { language: null }, content: [text(t)] });
    const emptyRow = { type: "tableRow", content: [{ type: "tableCell", content: [p()] }] };
    const row = { type: "tableRow", content: [{ type: "tableCell", content: [p(text("cell"))] }] };
    const out = CommentBodySchema.parse({
      content: doc(p(text("hi "), { type: "hardBreak" }), code("\n".repeat(5000)), { type: "table", content: [emptyRow, row, emptyRow] }),
    });
    expect(out).toEqual({ content: doc(p(text("hi")), p(text("cell"))), body: "hi\n\ncell", previewText: null });
    expect(CommentBodySchema.parse({ body: "hi\n\n```\n\n\n```" }).content).toEqual(doc(p(text("hi"))));
    expect(CommentBodySchema.safeParse({ content: doc(code("\n\n")) }).error?.issues[0].message).toBe("Comment cannot be empty.");
  });

  it("limits the parts and the size of a comment (#443)", () => {
    const message = "Your comment is too long. Shorten it or remove some links or formatting.";
    const list = (count: number) => ({ type: "bulletList", content: Array(count).fill({ type: "listItem", content: [p(text("a"))] }) });
    // As many list items as the text limit allows.
    expect(CommentBodySchema.safeParse({ content: doc(list(75)) }).success).toBe(true);

    let quoted: object = p(text("a"));
    for (let i = 0; i < 9; i++) quoted = { type: "blockquote", content: [quoted] };
    const nested = CommentBodySchema.safeParse({ content: doc(...Array(COMMENT_LIMITS.maxNodes / 10).fill(quoted)) });
    expect(nested.error?.issues[0]).toMatchObject({ path: ["content"], message });

    const link = text("a", [{ type: "link", attrs: { href: `https://example.com/${"x".repeat(1900)}` } } as { type: string }]);
    expect(CommentBodySchema.safeParse({ content: doc(p(...Array(8).fill(link))) }).success).toBe(true);
    expect(CommentBodySchema.safeParse({ content: doc(p(...Array(9).fill(link))) }).error?.issues[0].message).toBe(message);
  });

  it("rejects empty comments and invalid documents", () => {
    expect(CommentBodySchema.safeParse({ content: doc(p(text("   "))) }).error?.issues[0].message).toBe("Comment cannot be empty.");
    expect(CommentBodySchema.safeParse({}).success).toBe(false);
    expect(CommentBodySchema.safeParse({ content: { type: "nope" } }).error?.issues[0].message).toBe("Comment is not valid.");
  });
});
