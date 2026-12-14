import { describe, expect, it } from "vitest";
import { sanitizeRichText, type RichTextDoc } from "../src/rich-text/schema";
import {
  EDITOR_SAMPLE_DOC,
  SPOILER_STYLE,
  docToEditorHtml,
  editorHtmlToBlocks,
  joinEditorParts,
  readEditor,
  splitForEditor,
} from "../src/rich-text/editor";

const t = (text: string, marks?: { type: string; attrs?: { href: string } }[]) => ({
  type: "text",
  text,
  ...(marks ? { marks } : {}),
});
const p = (...content: ReturnType<typeof t>[]) => (content.length ? { type: "paragraph", content } : { type: "paragraph" });

describe("editor HTML", () => {
  it("round-trips a post that uses every tool", () => {
    expect(joinEditorParts(splitForEditor(EDITOR_SAMPLE_DOC))).toEqual(EDITOR_SAMPLE_DOC);
  });

  it("saves documents the server accepts unchanged", () => {
    const doc = joinEditorParts(splitForEditor(EDITOR_SAMPLE_DOC));
    expect(sanitizeRichText(doc)).toEqual(doc);
  });

  it("keeps tables aside, in place, between the editable parts", () => {
    expect(splitForEditor(EDITOR_SAMPLE_DOC).map((x) => x.kind)).toEqual(["html", "table", "html"]);
  });

  it("writes the editor's dialect", () => {
    expect(
      docToEditorHtml([
        { type: "heading", attrs: { level: 2 }, content: [t("Hi", [{ type: "bold" }])] },
        p(t("a < b & "), t("c", [{ type: "link", attrs: { href: 'https://x.io/?q="1"' } }, { type: "bold" }])),
        p(),
        { type: "bulletList", content: [{ type: "listItem", content: [p(t("one"))] }] },
        { type: "codeBlock", attrs: { language: null }, content: [{ type: "text", text: "x\ny" }] },
      ] as RichTextDoc["content"])
    ).toBe(
      [
        "<html>",
        "<h2>Hi</h2>",
        '<p>a &lt; b &amp; <a href="https://x.io/?q=&quot;1&quot;"><b>c</b></a></p>',
        "<br>",
        "<ul>\n<li>one</li>\n</ul>",
        "<codeblock>\n<p>x</p>\n<p>y</p>\n</codeblock>",
        "</html>",
      ].join("\n")
    );
  });

  it("opens an empty post as one empty line", () => {
    expect(splitForEditor(null)).toEqual([{ kind: "html", html: "<html>\n<p></p>\n</html>" }]);
    expect(readEditor(splitForEditor(null))).toEqual({ content: null, length: 0, error: null });
  });

  it("reads what the native input writes", () => {
    // As the Android input serialises it, with a style colour as it reports colours.
    const html = [
      "<html>",
      "<h2>Plan</h2>",
      "<p>Go <b>now</b> or <s>later</s>, <span style=\"background-color: #8A8F98;\">ending</span> &amp; done</p>",
      "<br>",
      "<ol>",
      "<li>first</li>",
      "<li><i>second</i></li>",
      "</ol>",
      "<blockquote>",
      "<p>wise</p>",
      "</blockquote>",
      "<p><u>underlined</u> <a href=\"https://a.io\">link</a></p>",
      "</html>",
    ].join("\n");
    expect(editorHtmlToBlocks(html)).toEqual([
      { type: "heading", attrs: { level: 2 }, content: [t("Plan")] },
      p(t("Go "), t("now", [{ type: "bold" }]), t(" or "), t("later", [{ type: "strike" }]), t(", "), t("ending", [{ type: "spoiler" }]), t(" & done")),
      p(),
      {
        type: "orderedList",
        attrs: { start: 1 },
        content: [
          { type: "listItem", content: [p(t("first"))] },
          { type: "listItem", content: [p(t("second", [{ type: "italic" }]))] },
        ],
      },
      { type: "blockquote", content: [p(t("wise"))] },
      p(t("underlined"), t(" "), t("link", [{ type: "link", attrs: { href: "https://a.io" } }])),
    ]);
  });

  it("drops formatting inside headings and code blocks", () => {
    const blocks = editorHtmlToBlocks("<html>\n<h1><b>Big</b></h1>\n<codeblock>\n<p><b>x</b></p>\n</codeblock>\n</html>");
    expect(blocks).toEqual([
      { type: "heading", attrs: { level: 2 }, content: [t("Big")] },
      { type: "codeBlock", attrs: { language: null }, content: [{ type: "text", text: "x" }] },
    ]);
  });

  it("carries spoilers and superscript through the editor's custom styles", () => {
    const html = docToEditorHtml([p(t("x"), t("2", [{ type: "superscript" }]), t(" "), t("s", [{ type: "spoiler" }]))] as RichTextDoc["content"]);
    expect(html).toContain(`background-color: ${SPOILER_STYLE.backgroundColor}`);
    expect(editorHtmlToBlocks(html)).toEqual([p(t("x"), t("2", [{ type: "superscript" }]), t(" "), t("s", [{ type: "spoiler" }]))]);
  });

  it("simplifies older posts without losing words", () => {
    const old = {
      type: "doc",
      content: [
        { type: "paragraph", content: [t("one"), { type: "hardBreak" }, t("two")] },
        {
          type: "bulletList",
          content: [
            {
              type: "listItem",
              content: [p(t("outer")), { type: "bulletList", content: [{ type: "listItem", content: [p(t("inner"))] }] }],
            },
          ],
        },
        { type: "orderedList", attrs: { start: 5 }, content: [{ type: "listItem", content: [p(t("five"))] }] },
      ],
    } as RichTextDoc;
    expect(joinEditorParts(splitForEditor(old)).content).toEqual([
      p(t("one two")),
      { type: "bulletList", content: [{ type: "listItem", content: [p(t("outer"))] }, { type: "listItem", content: [p(t("inner"))] }] },
      { type: "orderedList", attrs: { start: 1 }, content: [{ type: "listItem", content: [p(t("five"))] }] },
    ]);
  });

  it("decodes entities and ignores tags it doesn't know", () => {
    expect(editorHtmlToBlocks('<html><p>&lt;tag&gt; &#39;q&#x27; &nbsp;<img src="x"/><mention text="@a">@a</mention></p></html>')).toEqual([
      p(t("<tag> 'q'  "), t("@a")),
    ]);
  });

  it("drops empty lines left at the end", () => {
    expect(joinEditorParts([{ kind: "html", html: "<html>\n<p>hi</p>\n<br>\n<br>\n</html>" }]).content).toEqual([p(t("hi"))]);
  });
});
