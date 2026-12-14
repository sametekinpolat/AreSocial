import { describe, expect, it } from "vitest";
import { checkFetchUrl, isPublicAddress } from "@/lib/media/safe-fetch";
import { cleanText, decodeHtml, parseLinkMetadata } from "@/lib/media/link-metadata";
import { CreatePostSchema } from "@aresocial/shared/validations/post";
import { draftToFormData, editToFormData, postMediaToDraft, type PostDraft } from "@/lib/post-draft";

describe("isPublicAddress", () => {
  it.each([
    "127.0.0.1",
    "127.10.0.5",
    "10.1.2.3",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "169.254.169.254", // cloud metadata
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "255.255.255.255",
    "::1",
    "::",
    "fe80::1",
    "fd00::1",
    "::ffff:127.0.0.1",
    "::ffff:10.0.0.1",
    "::ffff:7f00:1", // hex form of 127.0.0.1
    "::127.0.0.1",
    "64:ff9b::a00:1",
    "2002:7f00:1::",
    "not-an-ip",
  ])("blocks %s", (ip) => expect(isPublicAddress(ip)).toBe(false));

  it.each(["93.184.216.34", "1.1.1.1", "172.32.0.1", "2606:4700:4700::1111", "::ffff:8.8.8.8"])("allows %s", (ip) =>
    expect(isPublicAddress(ip)).toBe(true)
  );
});

describe("checkFetchUrl", () => {
  const reason = (url: string) => {
    try {
      checkFetchUrl(url);
      return null;
    } catch (error) {
      return (error as Error).message;
    }
  };

  it("accepts plain http(s) links on standard ports", () => {
    expect(reason("https://example.com/a?b=1")).toBeNull();
    expect(reason("http://example.com:80/")).toBeNull();
  });

  it("refuses other schemes, ports, credentials and local names", () => {
    expect(reason("ftp://example.com")).toMatch(/http/);
    expect(reason("file:///etc/passwd")).toMatch(/http/);
    expect(reason("https://example.com:8443/")).toMatch(/port/);
    expect(reason("http://example.com:6379/")).toMatch(/port/);
    expect(reason("https://user:pw@example.com/")).toMatch(/credentials/);
    expect(reason("http://localhost/")).toMatch(/allowed/);
    expect(reason("http://api.localhost/")).toMatch(/allowed/);
    expect(reason("http://printer.local/")).toMatch(/allowed/);
    expect(reason("http://metadata.google.internal/")).toMatch(/allowed/);
  });
});

describe("parseLinkMetadata", () => {
  const page = "https://news.example.com/articles/42";

  it("reads OpenGraph tags and resolves a relative image", () => {
    const html = `<!doctype html><html><head>
      <meta property="og:title" content="Marathon route &amp; map">
      <meta property="og:description" content='Course, water stations and &#8220;the hill&#8221;.'>
      <meta property="og:site_name" content="Example News">
      <meta property="og:image" content="/img/route.jpg">
      <title>Ignored</title></head><body><meta property="og:title" content="from body"></body></html>`;
    expect(parseLinkMetadata(html, page)).toEqual({
      title: "Marathon route & map",
      description: "Course, water stations and “the hill”.",
      siteName: "Example News",
      imageUrl: "https://news.example.com/img/route.jpg",
    });
  });

  it("falls back to Twitter tags, then <title>", () => {
    const twitter = `<head><meta name="twitter:title" content="Tweet title"><meta name="twitter:image" content="https://cdn.example.com/t.png"></head>`;
    expect(parseLinkMetadata(twitter, page)).toMatchObject({ title: "Tweet title", imageUrl: "https://cdn.example.com/t.png" });
    expect(parseLinkMetadata("<head><title>\n  Plain   title \n</title></head>", page)).toMatchObject({
      title: "Plain title",
      imageUrl: null,
      siteName: null,
    });
  });

  it("ignores non-http images, comments and tags after <head>", () => {
    const html = `<head><!-- <meta property="og:title" content="commented"> -->
      <meta property="og:image" content="javascript:alert(1)">
      <meta property="og:image" content="data:image/png;base64,AAAA"></head>`;
    expect(parseLinkMetadata(html, page)).toEqual({ title: null, description: null, siteName: null, imageUrl: null });
  });

  it("strips bidi overrides and control characters, and caps lengths", () => {
    const html = `<head><meta property="og:title" content="evil‮txt.exe ${"x".repeat(400)}"></head>`;
    const { title } = parseLinkMetadata(html, page);
    expect(title).not.toMatch(/‮/);
    expect(title!.length).toBeLessThanOrEqual(200);
    expect(title!.endsWith("…")).toBe(true);
  });
});

describe("text and charset helpers", () => {
  it("cleanText collapses whitespace and returns null for blanks", () => {
    expect(cleanText("  a\n\tb  ", 10)).toBe("a b");
    expect(cleanText("   ", 10)).toBeNull();
    expect(cleanText(undefined, 10)).toBeNull();
  });

  it("decodes with the header charset, then <meta charset>, then UTF-8", () => {
    const latin1 = Buffer.from('<head><meta charset="iso-8859-1"><title>Caf\xe9</title></head>', "latin1");
    expect(decodeHtml(latin1, null)).toContain("Café");
    expect(decodeHtml(Buffer.from("<title>Café</title>"), "utf-8")).toContain("Café");
    expect(decodeHtml(Buffer.from("<title>Café</title>"), "no-such-charset")).toContain("Café");
  });
});

describe("link embed input", () => {
  it("keeps the preview flag and caps the link length", () => {
    const parse = (media: unknown) => CreatePostSchema.safeParse({ communityId: "c1", title: "Hello", media });
    const off = parse({ kind: "link", url: "https://example.com", preview: false });
    expect(off.success && off.data.media).toEqual({ kind: "link", url: "https://example.com", preview: false });
    expect(parse({ kind: "link", url: `https://example.com/${"a".repeat(2100)}` }).success).toBe(false);
  });

  it("sends preview: false when the author removed it", () => {
    const fd = (noPreview?: boolean) =>
      JSON.parse(
        draftToFormData({ title: "T", content: null, bodyLength: 0, media: { kind: "link", url: "example.com", noPreview } }).get(
          "media"
        ) as string
      );
    expect(fd()).toEqual({ kind: "link", url: "https://example.com", preview: true });
    expect(fd(true)).toMatchObject({ preview: false });
  });
});

describe("editing a post's media", () => {
  const photos = postMediaToDraft({
    kind: "photos",
    photos: [
      { id: "m1", url: "https://media.test/1.webp", alt: null, caption: "First", width: 1, height: 1 },
      { id: "m2", url: "https://media.test/2.webp", alt: null, caption: null, width: 1, height: 1 },
    ],
  });
  const draft = (media: PostDraft["media"]): PostDraft => ({ title: "T", content: null, bodyLength: 0, media });
  const sent = (media: PostDraft["media"], initial = photos) => editToFormData(draft(media), initial).get("media");

  it("turns posted photos into ready draft items", () => {
    expect(photos).toMatchObject({
      kind: "photos",
      photos: [
        { id: "m1", file: null, caption: "First", upload: { status: "ready", mediaId: "m1" } },
        { id: "m2", caption: "", upload: { status: "ready", mediaId: "m2" } },
      ],
    });
  });

  it("sends media only when it changed, and null when it was removed", () => {
    if (photos?.kind !== "photos") throw new Error("expected photos");
    expect(sent(photos)).toBeNull(); // unchanged: not sent
    const reordered = { kind: "photos" as const, photos: [photos.photos[1], photos.photos[0]] };
    expect(JSON.parse(sent(reordered) as string)).toEqual({ kind: "photos", uploadIds: ["m2", "m1"], captions: ["", "First"] });
    expect(sent(null)).toBe("null");

    const link = postMediaToDraft({ kind: "link", url: "https://example.com/", preview: null });
    expect(sent(link, link)).toBeNull();
    expect(JSON.parse(sent({ kind: "link", url: "example.org" }, link) as string)).toMatchObject({ url: "https://example.org" });
    expect(sent(link, null)).not.toBeNull();
  });
});
