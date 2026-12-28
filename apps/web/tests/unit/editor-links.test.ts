import { Editor } from "@tiptap/core";
import { EditorState } from "@tiptap/pm/state";
import { describe, expect, it } from "vitest";
import { postBodyExtensions } from "@/components/rich-text/editor-extensions";

/** Links the web editor makes by itself once a space follows the word (#496). */
function typed(word: string): string[] {
  const content = { type: "doc", content: [{ type: "paragraph" }] };
  const editor = new Editor({ element: null, content, extensions: postBodyExtensions({ placeholder: "" }) });
  // Without a page there is no view, so the extensions' plugins are added here.
  let state = EditorState.create({ doc: editor.state.doc, plugins: editor.extensionManager.plugins });
  state = state.apply(state.tr.insertText(word, 1));
  state = state.apply(state.tr.insertText(" "));
  const hrefs: string[] = [];
  state.doc.descendants((node) => {
    for (const mark of node.marks) if (mark.type.name === "link") hrefs.push(mark.attrs.href as string);
  });
  return hrefs;
}

describe("web editor autolink", () => {
  it.each(["https://example.com", "https://en.wikipedia.org/wiki/Hawai'i"])("links %s", (word) => expect(typed(word)).toEqual([word]));

  it.each(["https://arel.edu.tr'ye", "https://arel.edu.tr/duyurular’da", "main.py", "iyi.de"])("leaves %s for the save", (word) =>
    expect(typed(word)).toEqual([])
  );
});
