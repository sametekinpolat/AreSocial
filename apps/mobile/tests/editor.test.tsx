import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";
import { Pressable, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LIVE_LINK } from "@aresocial/shared/link-rules";
import { SPOILER_STYLE, EDITOR_SAMPLE_DOC } from "@aresocial/shared/rich-text/editor";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { EditorToolbar } from "@/components/editor/editor-toolbar";
import { RichTextEditor } from "@/components/editor/rich-text-editor";
import { useRichTextEditor } from "@/components/editor/use-rich-text-editor";
import { toSuperscript } from "@/components/rich-text/rich-text";
import EditorSpike from "@/app/editor-spike";
import { ThemeProvider } from "@/theme/theme-provider";

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

/** The editor and toolbar, with the saved document printed for assertions. */
function Harness({ initial = null }: { initial?: RichTextDoc | null }) {
  const editor = useRichTextEditor(initial);
  const [flushed, setFlushed] = useState("");
  return (
    <>
      <Pressable testID="flush" onPress={async () => setFlushed(JSON.stringify((await editor.flush()).content))} />
      <Text testID="flushed">{flushed}</Text>
      <RichTextEditor editor={editor} />
      <EditorToolbar editor={editor} />
      <Text testID="doc">{JSON.stringify(editor.read.content)}</Text>
    </>
  );
}

const wrap = (ui: React.ReactElement) =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ThemeProvider scheme="light">{ui}</ThemeProvider>
    </SafeAreaProvider>
  );

type Mocked = { calls: unknown[][]; html?: string };
const doc = () => JSON.parse(String(screen.getByTestId("doc").props.children)) as RichTextDoc | null;
const fields = () => screen.getAllByTestId("editor-text");
const api = (i = 0) => fields()[i].props.editorApi as Mocked;
const press = async (label: string) => await fireEvent.press(screen.getByRole("button", { name: label }));
const button = (label: string) => screen.getByRole("button", { name: label });

/** The user types: the field now holds this HTML, and it reports a text change. */
async function type(html: string, i = 0) {
  api(i).html = html;
  await act(async () => fields()[i].props.onChangeText({ nativeEvent: { value: "" } }));
}
/** Typing pauses, so the editor reads the fields. */
async function pause() {
  await act(async () => {
    jest.advanceTimersByTime(300);
  });
}
const paragraph = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });
const off = { isActive: false, isConflicting: false, isBlocking: false };
const on = { ...off, isActive: true };
const baseState = {
  bold: off, italic: off, underline: off, strikeThrough: off, inlineCode: off,
  h1: off, h2: off, h3: off, h4: off, h5: off, h6: off,
  codeBlock: off, blockQuote: off, orderedList: off, unorderedList: off,
  link: off, image: off, mention: off, checkboxList: off, alignment: "left",
  customStyle: { foregroundColor: "", backgroundColor: "", fontSize: 0, fontFamily: "" },
};
async function nativeState(patch: Partial<typeof baseState>, i = 0) {
  await act(async () => fields()[i].props.onChangeState({ nativeEvent: { ...baseState, ...patch } }));
}
async function focus(i = 0) {
  await act(async () => fields()[i].props.onFocus({}));
}

describe("native editor", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("starts empty with a placeholder and an idle toolbar", async () => {
    await wrap(<Harness />);
    expect(fields()).toHaveLength(1);
    expect(fields()[0].props.placeholder).toBe("Body text (optional)");
    expect(doc()).toBeNull();
    expect(button("Bold")).toBeDisabled();
  });

  it("offers the web's tools except superscript and tables", async () => {
    await wrap(<Harness />);
    const labels = screen.getAllByRole("button").map((b) => b.props.accessibilityLabel);
    expect(labels).toEqual(["Bold", "Italic", "Strikethrough", "Heading", "Link", "Bullet list", "Numbered list", "Spoiler", "Quote", "Code", "Code block"]);
  });

  it("drives the native field's own toggles", async () => {
    await wrap(<Harness />);
    await focus();
    for (const label of ["Bold", "Italic", "Strikethrough", "Heading", "Bullet list", "Numbered list", "Quote", "Code", "Code block"]) await press(label);
    expect(api().calls.map((c) => c[0])).toEqual([
      "toggleBold", "toggleItalic", "toggleStrikeThrough", "toggleH2", "toggleUnorderedList", "toggleOrderedList", "toggleBlockQuote", "toggleInlineCode", "toggleCodeBlock",
    ]);
  });

  it("marks spoilers with the editor's shade, and clears it", async () => {
    await wrap(<Harness />);
    await focus();
    await press("Spoiler");
    await nativeState({ customStyle: { ...baseState.customStyle, backgroundColor: SPOILER_STYLE.backgroundColor } });
    expect(button("Spoiler")).toBeSelected();
    await press("Spoiler");
    expect(api().calls).toEqual([["setStyle", { backgroundColor: SPOILER_STYLE.backgroundColor }], ["setStyle", { backgroundColor: null }]]);
  });

  it("shows the styles at the caret", async () => {
    await wrap(<Harness />);
    await focus();
    await nativeState({ bold: on, unorderedList: on });
    expect(button("Bold")).toBeSelected();
    expect(button("Bullet list")).toBeSelected();
    expect(button("Italic")).not.toBeSelected();
  });

  it("allows no other formatting in headings or code blocks", async () => {
    await wrap(<Harness />);
    await focus();
    await nativeState({ h2: on });
    for (const label of ["Bold", "Italic", "Strikethrough", "Link", "Spoiler", "Code"]) expect(button(label)).toBeDisabled();
    expect(button("Heading")).toBeSelected();
    expect(button("Bullet list")).toBeEnabled();
    await nativeState({ codeBlock: on });
    expect(button("Bold")).toBeDisabled();
  });

  it("reads the field only once typing pauses", async () => {
    await wrap(<Harness />);
    await type("<html>\n<p>h</p>\n</html>");
    await type("<html>\n<p>hi</p>\n</html>");
    await act(async () => {
      jest.advanceTimersByTime(200);
    });
    expect(doc()).toBeNull();
    await pause();
    expect(doc()).toEqual({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "hi" }] }] });
  });

  it("gets the latest body for a save without waiting for a pause", async () => {
    await wrap(<Harness />);
    await type("<html>\n<p>now</p>\n</html>");
    await act(async () => fireEvent.press(screen.getByTestId("flush")));
    expect(JSON.parse(String(screen.getByTestId("flushed").props.children))).toEqual({
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "now" }] }],
    });
  });

  it("saves what the field writes as a post document", async () => {
    await wrap(<Harness />);
    await type('<html>\n<h2>Hi</h2>\n<p>a <b>b</b> <span style="background-color: #8A8F98;">c</span></p>\n<br>\n</html>');
    await pause();
    expect(doc()).toEqual({
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Hi" }] },
        {
          type: "paragraph",
          content: [
            { type: "text", text: "a " },
            { type: "text", text: "b", marks: [{ type: "bold" }] },
            { type: "text", text: " " },
            { type: "text", text: "c", marks: [{ type: "spoiler" }] },
          ],
        },
      ],
    });
  });

  it("links the selection with custom text", async () => {
    await wrap(<Harness />);
    await focus();
    await act(async () => fields()[0].props.onChangeSelection({ nativeEvent: { start: 2, end: 6, text: "docs" } }));
    await press("Link");
    expect(screen.getByLabelText("Link text").props.value).toBe("docs");
    await fireEvent.changeText(screen.getByLabelText("Link address"), "example.com");
    await press("Add link");
    expect(api().calls).toContainEqual(["setLink", 2, 6, "docs", "https://example.com"]);
  });

  it("refuses links that aren't http(s)", async () => {
    await wrap(<Harness />);
    await focus();
    await press("Link");
    await fireEvent.changeText(screen.getByLabelText("Link address"), "javascript:alert(1)");
    await press("Add link");
    expect(screen.getByText("Enter a valid http(s) link.")).toBeTruthy();
    expect(api().calls.find((c) => c[0] === "setLink")).toBeUndefined();
  });

  it("links only whole addresses while typing (#496)", async () => {
    await wrap(<Harness />);
    expect(fields()[0].props.linkRegex).toBe(LIVE_LINK);
  });

  it("edits a link under the caret, or removes it", async () => {
    await wrap(<Harness />);
    await focus();
    await act(async () => fields()[0].props.onLinkDetected({ text: "site", url: "https://a.io", start: 0, end: 4 }));
    await act(async () => fields()[0].props.onChangeSelection({ nativeEvent: { start: 2, end: 2, text: "" } }));
    await press("Link");
    expect(screen.getByLabelText("Link address").props.value).toBe("https://a.io");
    await press("Remove");
    expect(api().calls).toContainEqual(["removeLink", 0, 4]);
  });

  it("keeps tables from web posts, shown as they are and saved in place", async () => {
    await wrap(<Harness initial={EDITOR_SAMPLE_DOC} />);
    expect(fields()).toHaveLength(2);
    expect(screen.getByText("This part can be edited on the web.")).toBeTruthy();
    // Everything comes back as it was, line break included.
    expect(doc()).toEqual(EDITOR_SAMPLE_DOC);
  });

  it("shows a quote with a table whole, and keeps it (#434)", async () => {
    const quote = { type: "blockquote", content: [paragraph("Results"), EDITOR_SAMPLE_DOC.content.find((b) => b.type === "table")!] };
    const initial = { type: "doc", content: [paragraph("Before"), quote] } as RichTextDoc;
    await wrap(<Harness initial={initial} />);
    expect(screen.getByText("Results")).toBeTruthy();
    expect(screen.getByText("Ada")).toBeTruthy();
    expect(screen.getByText("This part can be edited on the web.")).toBeTruthy();
    await type("<html>\n<p>Changed</p>\n</html>");
    await pause();
    expect(doc()).toEqual({ type: "doc", content: [paragraph("Changed"), quote] });
  });

  it("compares with the field's own form of the text, which it reports as it loads (#434)", async () => {
    const lists = [3, 7].map((start) => ({ type: "orderedList", attrs: { start }, content: [{ type: "listItem", content: [paragraph(`from ${start}`)] }] }));
    const initial = { type: "doc", content: [...lists, { type: "paragraph" }, paragraph("end")] } as RichTextDoc;
    await wrap(<Harness initial={initial} />);
    // It shows both lists as one, and drops the empty line.
    const own = "<html>\n<ol>\n<li>from 3</li>\n<li>from 7</li>\n</ol>\n<p>end</p>\n</html>";
    await type(own);
    await pause();
    expect(doc()).toEqual(initial);
    await type(own.replace("end", "the end"));
    await pause();
    expect(doc()).toEqual({ type: "doc", content: [...initial.content.slice(0, 3), paragraph("the end")] });
  });

  it("saves a change of formatting alone, which the field doesn't report (#434)", async () => {
    await wrap(<Harness initial={{ type: "doc", content: [paragraph("word")] } as RichTextDoc} />);
    await focus();
    await press("Bold");
    api().html = "<html>\n<p><b>word</b></p>\n</html>";
    const bold = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "word", marks: [{ type: "bold" }] }] }] };
    await act(async () => fireEvent.press(screen.getByTestId("flush")));
    expect(JSON.parse(String(screen.getByTestId("flushed").props.children))).toEqual(bold);
    expect(doc()).toEqual(bold);
  });

  it("opens the test screen with the sample and a length counter", async () => {
    await wrap(<EditorSpike />);
    expect(fields()).toHaveLength(2);
    expect(screen.getByText(/\/ 2[.,]000/)).toBeTruthy();
  });

  it("loads a long post just under the limit, for checking typing speed", async () => {
    await wrap(<EditorSpike />);
    await press("Long post");
    const [count] = String(screen.getByText(/\/ 2[.,]000/).props.children.join("")).split(" / ");
    const length = Number(count.replace(/[.,]/g, ""));
    expect(length).toBeGreaterThan(1800);
    expect(length).toBeLessThanOrEqual(2000);
  });
});

describe("superscript", () => {
  it("uses raised characters where they exist", () => {
    expect(toSuperscript("2")).toBe("²");
    expect(toSuperscript("n+1")).toBe("ⁿ⁺¹");
    expect(toSuperscript("rd")).toBe("ʳᵈ");
    expect(toSuperscript("Q")).toBeNull();
  });
});
