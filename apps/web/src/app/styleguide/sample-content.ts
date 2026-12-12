/**
 * Sample rich text and media for the dev styleguide. Small builders keep the
 * documents readable; they produce the same JSON the editor stores.
 */
import type { RichTextBlock, RichTextDoc, RichTextInline, RichTextMark, RichTextText } from "@aresocial/shared/rich-text/schema";
import { toPlainText } from "@aresocial/shared/rich-text/plain-text";
import type { LocalMediaFile } from "@/lib/post-draft";
import type { PostPhoto } from "@aresocial/shared/posts";

type Inline = string | RichTextInline;
const inl = (parts: Inline[]): RichTextInline[] => parts.map((p) => (typeof p === "string" ? { type: "text", text: p } : p));
const mark = (type: Exclude<RichTextMark["type"], "link">) => (text: string): RichTextText => ({ type: "text", text, marks: [{ type }] });

export const b = mark("bold");
export const i = mark("italic");
export const s = mark("strike");
export const sup = mark("superscript");
export const code = mark("code");
export const spoiler = mark("spoiler");
export const a = (text: string, href: string): RichTextText => ({ type: "text", text, marks: [{ type: "link", attrs: { href } }] });

export const p = (...parts: Inline[]): RichTextBlock => ({ type: "paragraph", content: inl(parts) });
export const h = (text: string): RichTextBlock => ({ type: "heading", attrs: { level: 2 }, content: inl([text]) });
export const quote = (...blocks: RichTextBlock[]): RichTextBlock => ({ type: "blockquote", content: blocks });
export const ul = (...items: Inline[][]): RichTextBlock => ({
  type: "bulletList",
  content: items.map((parts) => ({ type: "listItem", content: [p(...parts)] })),
});
export const ol = (...items: Inline[][]): RichTextBlock => ({
  type: "orderedList",
  attrs: { start: 1 },
  content: items.map((parts) => ({ type: "listItem", content: [p(...parts)] })),
});
export const pre = (text: string, language: string | null = null): RichTextBlock => ({
  type: "codeBlock",
  attrs: { language },
  content: [{ type: "text", text }],
});
export const table = (head: string[], ...rows: string[][]): RichTextBlock => ({
  type: "table",
  content: [
    { type: "tableRow", content: head.map((t) => ({ type: "tableHeader", content: [p(t)] })) },
    ...rows.map((r) => ({ type: "tableRow" as const, content: r.map((t) => ({ type: "tableCell" as const, content: [p(t)] })) })),
  ],
});
export const doc = (...content: RichTextBlock[]): RichTextDoc => ({ type: "doc", content });

/** `content` plus the plain-text `body` the server would derive from it. */
export const rich = (d: RichTextDoc) => ({ content: d, body: toPlainText(d) });

/** Every format the editor offers, in one post. */
export const SAMPLE_DOC = doc(
  p("We meet at the ", b("pier at 6:30"), ". All paces welcome, ", i("coffee after"), "! Last week's ", s("5 km"), " 6 km loop felt great."),
  h("Route"),
  ol(["Pier → lighthouse (5 km, flat)"], ["Lighthouse → old harbour (", b("hills!"), ")"], ["Back along the beach"]),
  h("Bring"),
  ul(["Water"], ["A headlamp: sunrise is at 7:02 and it's 12", sup("°C"), "."], ["Good vibes"]),
  quote(p("The best pace is the one you can still talk at.")),
  p("Plot twist about the route: ", spoiler("we finish at the bakery"), ". Full map on ", a("the club page", "https://example.com/runners/route"), "."),
  p("Strava club code: ", code("ARE-RUN-26")),
  pre("pace = distance / time\nif (pace > 6) coffee += 1", "js"),
  table(["Group", "Pace", "Lead"], ["Easy", "6:30 /km", "Deniz"], ["Steady", "5:30 /km", "Mira"], ["Fast", "4:45 /km", "Can"])
);

const PHOTO_FILES = ["photo-sunrise", "photo-coast", "photo-trail", "photo-night", "photo-dunes"];

export const MOCK_PHOTOS: PostPhoto[] = PHOTO_FILES.map((name, n) => ({
  id: `ph${n}`,
  url: `/styleguide/${name}.svg`,
  alt: name.replace("photo-", "").replace(/^\w/, (c) => c.toUpperCase()),
  caption: n === 0 ? "Golden hour from the end of the pier, right before the wind dropped." : null,
  width: null,
  height: null,
}));

/** The same photos as local picks, for the editor's media section. */
export const MOCK_PHOTO_DRAFTS: LocalMediaFile[] = MOCK_PHOTOS.slice(0, 3).map((photo) => ({
  id: photo.id,
  name: `${photo.alt?.toLowerCase()}.jpg`,
  file: null,
  previewUrl: photo.url,
}));

export const MOCK_VIDEO_POSTER = "/styleguide/photo-coast.svg";
export const MOCK_LINK_PREVIEW_IMAGE = "/styleguide/link-preview.svg";
