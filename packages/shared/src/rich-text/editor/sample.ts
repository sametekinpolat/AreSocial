import type { RichTextDoc } from "../schema";

/**
 * A post using every tool on the toolbar, as the web saves it (#180). The
 * editor tests round-trip it, and the app's editor test screen opens it.
 */
export const EDITOR_SAMPLE_DOC: RichTextDoc = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Study group this week" }] },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "We meet " },
        { type: "text", text: "Thursday", marks: [{ type: "bold" }] },
        { type: "text", text: " at " },
        { type: "text", text: "5 pm", marks: [{ type: "bold" }, { type: "italic" }] },
        { type: "text", text: ", room " },
        { type: "text", text: "B2", marks: [{ type: "strike" }] },
        { type: "text", text: " B3" },
        { type: "text", text: "rd", marks: [{ type: "superscript" }] },
        { type: "text", text: " floor. Notes: " },
        { type: "text", text: "the doc", marks: [{ type: "link", attrs: { href: "https://example.com" } }] },
        { type: "text", text: ". Quiz answer: " },
        { type: "text", text: "42", marks: [{ type: "spoiler" }] },
        { type: "text", text: ". Run " },
        { type: "text", text: "npm test", marks: [{ type: "code" }] },
        { type: "text", text: " first." },
      ],
    },
    {
      type: "bulletList",
      content: [
        { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Bring the slides" }] }] },
        { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Read chapter 4" }] }] },
      ],
    },
    {
      type: "orderedList",
      attrs: { start: 1 },
      content: [
        { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "First topic" }] }] },
        { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Second topic" }] }] },
      ],
    },
    {
      type: "blockquote",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "Practice beats talent" }] },
        { type: "paragraph", content: [{ type: "text", text: "when talent doesn't practice." }] },
      ],
    },
    { type: "codeBlock", attrs: { language: null }, content: [{ type: "text", text: "const a = 1;\nconst b = 2;" }] },
    {
      type: "table",
      content: [
        {
          type: "tableRow",
          content: [
            { type: "tableHeader", content: [{ type: "paragraph", content: [{ type: "text", text: "Name" }] }] },
            { type: "tableHeader", content: [{ type: "paragraph", content: [{ type: "text", text: "Score" }] }] },
          ],
        },
        {
          type: "tableRow",
          content: [
            { type: "tableCell", content: [{ type: "paragraph", content: [{ type: "text", text: "Ada", marks: [{ type: "bold" }] }] }] },
            { type: "tableCell", content: [{ type: "paragraph" }] },
          ],
        },
      ],
    },
    { type: "paragraph", content: [{ type: "text", text: "See you there!" }] },
  ],
};
