import { fireEvent, render, screen } from "@testing-library/react-native";
import * as WebBrowser from "expo-web-browser";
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
    await fireEvent.press(screen.getByRole("button", { name: "Spoiler, double tap to reveal" }));
    expect(screen.getByText("they win")).toBeOnTheScreen();
  });

  it("previews as one clamped paragraph with no links", async () => {
    await wrap(<RichText doc={doc} preview />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.getByText(/Read/)).toHaveProp("numberOfLines", 3);
  });

  it("shows older Markdown-only posts as plain text", async () => {
    await wrap(<PostBody content={null} body="**old** post" />);
    expect(screen.getByText("**old** post")).toBeOnTheScreen();
  });
});
