import { fireEvent, render, screen } from "@testing-library/react-native";
import * as WebBrowser from "expo-web-browser";
import { Pressable } from "react-native";
import { EDITOR_SAMPLE_DOC } from "@aresocial/shared/rich-text/editor";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { PostBody, RichText } from "@/components/rich-text/rich-text";
import { ThemeProvider } from "@/theme/theme-provider";

const wrap = (ui: React.ReactElement) => render(<ThemeProvider scheme="light">{ui}</ThemeProvider>);
const text = (t: string, marks?: { type: string; attrs?: { href: string } }[]) => ({ type: "text", text: t, ...(marks ? { marks } : {}) });

const doc = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 2 }, content: [text("Week 3")] },
    {
      type: "paragraph",
      content: [
        text("Read "),
        text("chapter 4", [{ type: "bold" }]),
        { type: "hardBreak" },
        text("see "),
        text("the notes", [{ type: "link", attrs: { href: "https://example.com/notes" } }]),
        text(" and "),
        text("this", [{ type: "link", attrs: { href: "javascript:alert(1)" } }]),
        text(". Ending: "),
        text("they win", [{ type: "spoiler" }]),
      ],
    },
    { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [text("first")] }] }] },
    { type: "orderedList", attrs: { start: 3 }, content: [{ type: "listItem", content: [{ type: "paragraph", content: [text("third")] }] }] },
    { type: "blockquote", content: [{ type: "paragraph", content: [text("quoted")] }] },
    { type: "codeBlock", attrs: { language: null }, content: [text("const a = 1;")] },
    {
      type: "table",
      content: [
        { type: "tableRow", content: [{ type: "tableHeader", content: [{ type: "paragraph", content: [text("Day")] }] }] },
        { type: "tableRow", content: [{ type: "tableCell", content: [{ type: "paragraph", content: [text("Monday")] }] }] },
      ],
    },
  ],
} as RichTextDoc;

/** The classes a piece of text was styled with (NativeWind keeps them on the element in tests). */
const classes = (t: string | RegExp) => String(screen.getByText(t).props.className ?? "");

describe("parity document (#180)", () => {
  // The same document the web's renderer test checks, piece by piece.
  it("shows every mark and block the web shows", async () => {
    await wrap(<RichText doc={EDITOR_SAMPLE_DOC} />);
    expect(screen.getByRole("header", { name: "Study group this week" })).toBeOnTheScreen();
    expect(classes("Thursday")).toContain("font-body-bold");
    expect(classes("5 pm")).toContain("italic");
    expect(classes("B2")).toContain("line-through");
    expect(screen.getByText("ʳᵈ")).toBeOnTheScreen(); // superscript, raised
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByText(/the doc/)).toBeOnTheScreen();
    expect(screen.queryByText("42")).toBeNull(); // spoiler, hidden
    expect(screen.getByRole("button", { name: "Spoiler, double tap to reveal" })).toBeOnTheScreen();
    expect(classes("npm test")).toContain("font-mono");
    expect(screen.getByText("Bring the slides")).toBeOnTheScreen();
    expect(screen.getAllByText("•")).toHaveLength(2);
    expect(screen.getByText("1.")).toBeOnTheScreen();
    expect(screen.getByText("Practice beats talent")).toBeOnTheScreen();
    expect(screen.getByText("const a = 1;\nconst b = 2;")).toBeOnTheScreen();
    expect(screen.getByText("Name")).toBeOnTheScreen();
    expect(screen.getByText("Ada")).toBeOnTheScreen();
    expect(screen.getByText("See you there!\nThe organisers")).toBeOnTheScreen(); // line break
  });
});

describe("blocks and marks newer than the app (#444)", () => {
  const newer = {
    type: "doc",
    content: [
      { type: "paragraph", content: [text("marked", [{ type: "highlight" }])] },
      { type: "callout", content: [text("Bring a pen")] },
      { type: "poll" },
    ],
  } as unknown as RichTextDoc;

  it.each([false, true])("keeps their text (preview: %s)", async (preview) => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    await wrap(<RichText doc={newer} preview={preview} />);
    for (const t of [/marked/, /Bring a pen/, /Update the app to see this part/]) expect(screen.getAllByText(t).length).toBeGreaterThan(0);
  });
});

describe("RichText", () => {
  beforeEach(() => jest.mocked(WebBrowser.openBrowserAsync).mockClear());

  it("renders every block type", async () => {
    await wrap(<RichText doc={doc} />);
    expect(screen.getByRole("header", { name: "Week 3" })).toBeOnTheScreen();
    expect(screen.getByText("chapter 4")).toBeOnTheScreen();
    expect(screen.getByText("first")).toBeOnTheScreen();
    expect(screen.getByText("•")).toBeOnTheScreen();
    expect(screen.getByText("3.")).toBeOnTheScreen();
    expect(screen.getByText("quoted")).toBeOnTheScreen();
    expect(screen.getByText("const a = 1;")).toBeOnTheScreen();
    expect(screen.getByText("Day")).toBeOnTheScreen();
    expect(screen.getByText("Monday")).toBeOnTheScreen();
  });

  it("opens web links in the in-app browser", async () => {
    await wrap(<RichText doc={doc} />);
    await fireEvent.press(screen.getByText(/the notes/));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith("https://example.com/notes", expect.any(Object));
  });

  it("never opens links that aren't web links", async () => {
    await wrap(<RichText doc={doc} />);
    expect(screen.getAllByRole("link")).toHaveLength(1);
    await fireEvent.press(screen.getByText("this"));
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
  });

  it("hides spoilers until tapped", async () => {
    await wrap(<RichText doc={doc} />);
    expect(screen.queryByText("they win")).toBeNull();
    const hidden = screen.getByRole("button", { name: "Spoiler, double tap to reveal" });
    expect(hidden).toBeCollapsed();
    await fireEvent.press(hidden);
    expect(screen.getByText("they win")).toBeOnTheScreen();
  });

  describe("hiding again (#174)", () => {
    const spoilerDoc = (...content: ReturnType<typeof text>[]) =>
      ({ type: "doc", content: [{ type: "paragraph", content }] }) as RichTextDoc;
    const reveal = () => fireEvent.press(screen.getByRole("button", { name: "Spoiler, double tap to reveal" }));

    it("hides a shown spoiler when tapped again", async () => {
      await wrap(<RichText doc={spoilerDoc(text("they win", [{ type: "spoiler" }]))} />);
      await reveal();
      const shown = screen.getByRole("button", { name: "they win" });
      expect(shown).toBeExpanded();
      expect(shown).toHaveProp("accessibilityHint", "Double tap to hide");
      await fireEvent.press(shown);
      expect(screen.queryByText("they win")).toBeNull();
      expect(screen.getByRole("button", { name: "Spoiler, double tap to reveal" })).toBeOnTheScreen();
    });

    it("treats neighbouring spoiler text with different marks as one spoiler", async () => {
      await wrap(<RichText doc={spoilerDoc(text("bold", [{ type: "bold" }, { type: "spoiler" }]), text(" plain", [{ type: "spoiler" }]))} />);
      expect(screen.getAllByRole("button")).toHaveLength(1);
      await reveal();
      expect(screen.getByText("bold")).toBeOnTheScreen();
      expect(screen.getByText(/plain/)).toBeOnTheScreen();
      await fireEvent.press(screen.getByText("bold"));
      expect(screen.queryByText("bold")).toBeNull();
      expect(screen.queryByText(/plain/)).toBeNull();
    });

    it("opens the link instead of hiding a shown spoiler inside a link", async () => {
      const href = "https://example.com/ending";
      await wrap(<RichText doc={spoilerDoc(text("the ending", [{ type: "spoiler" }, { type: "link", attrs: { href } }]))} />);
      await reveal();
      expect(screen.queryByRole("button")).toBeNull();
      await fireEvent.press(screen.getByText("the ending"));
      expect(screen.getByText("the ending")).toBeOnTheScreen();
      expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(href, expect.any(Object));
    });

    it("hides again in feed previews without opening the post", async () => {
      const open = jest.fn();
      await wrap(
        <Pressable onPress={open}>
          <RichText doc={spoilerDoc(text("they win", [{ type: "spoiler" }]))} preview />
        </Pressable>
      );
      await reveal();
      await fireEvent.press(screen.getByText("they win"));
      expect(screen.queryByText("they win")).toBeNull();
      expect(open).not.toHaveBeenCalled();
    });
  });

  it("previews as one clamped paragraph with no links", async () => {
    await wrap(<RichText doc={doc} preview />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.getByText(/Read/)).toHaveProp("numberOfLines", 3);
  });

  describe("Markdown bodies (#214)", () => {
    const event = [
      "# Study night",
      "",
      "**Start:** Dec 14, 18:00",
      "",
      "- [ ] bring notes",
      "- [x] book the room",
      "",
      "[Room map](https://example.com/map) and [bad](javascript:alert(1))",
    ].join("\n");

    it("formats Markdown like the web instead of showing the symbols", async () => {
      await wrap(<PostBody content={null} body={event} />);
      expect(screen.queryByText(/\*\*Start/)).toBeNull();
      expect(screen.queryByText(/# Study/)).toBeNull();
      expect(screen.getByText("Study night")).toBeOnTheScreen();
      expect(screen.getByText("Start:")).toBeOnTheScreen();
      expect(screen.getByText(/☐ bring notes/)).toBeOnTheScreen();
      expect(screen.getByText(/☑ book the room/)).toBeOnTheScreen();
      // Only the http link opens; the javascript: one stays text.
      expect(screen.getAllByRole("link")).toHaveLength(1);
      await fireEvent.press(screen.getByText(/Room map/));
      expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith("https://example.com/map", expect.anything());
    });

    it("previews Markdown as one clamped paragraph without symbols", async () => {
      await wrap(<PostBody content={null} body={"**old** post"} preview />);
      expect(screen.queryByText(/\*\*/)).toBeNull();
      expect(screen.getByText(/post/)).toHaveProp("numberOfLines", 3);
    });

    it("prefers the rich-text document when a post has both", async () => {
      await wrap(<PostBody content={doc as RichTextDoc} body="**ignored**" />);
      expect(screen.getByText("Week 3")).toBeOnTheScreen();
      expect(screen.queryByText("ignored")).toBeNull();
    });

    it("renders nothing for a post with no body", async () => {
      await wrap(<PostBody content={null} body={null} />);
      expect(screen.queryAllByText(/./)).toHaveLength(0);
    });
  });
});
