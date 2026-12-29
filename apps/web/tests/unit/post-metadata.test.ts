import { describe, expect, it } from "vitest";
import type { PostMedia } from "@aresocial/shared/posts";
import { postMetadata } from "@/lib/post-metadata";

const post = { id: "p1", title: "Exam notes", excerpt: "Chapter 1", communityName: "math", media: null as PostMedia | null };
const photo = { id: "m1", url: "https://cdn/lg.webp", alt: "A whiteboard", width: 2048, height: 1536 };
const link = (preview: Extract<PostMedia, { kind: "link" }>["preview"]): PostMedia => ({ kind: "link", url: "https://a.example", preview });

describe("postMetadata (#485)", () => {
  it("shows the title, the text and the community, with one canonical address", () => {
    const title = "Exam notes · c/math";
    expect(postMetadata(post)).toMatchObject({
      title,
      description: "Chapter 1",
      alternates: { canonical: "/communities/math/comments/p1/exam_notes" },
      openGraph: { type: "article", siteName: "AreSocial", title, description: "Chapter 1", images: undefined },
      twitter: { card: "summary", title, description: "Chapter 1", images: undefined },
    });
  });

  it("cuts long text at a word, and says where a post without text is", () => {
    const { description } = postMetadata({ ...post, excerpt: "word ".repeat(59) + "end" });
    expect(description).toMatch(/word…$/);
    expect(description!.length).toBeLessThanOrEqual(201);
    expect(postMetadata({ ...post, excerpt: "" }).description).toBe("A post in c/math on AreSocial");
  });

  it("never takes the hidden text or the author from the post", () => {
    const full = { ...post, excerpt: "It was [spoiler]", body: "It was the butler", authorName: "Ada", authorHandle: "ada" };
    expect(JSON.stringify(postMetadata(full))).not.toMatch(/butler|ada/i);
  });

  it("uses the first photo, in a size for previews when there is one", () => {
    const images = (srcSet: string | null) =>
      postMetadata({ ...post, media: { kind: "photos", photos: [{ ...photo, srcSet }, { ...photo, url: "https://cdn/2.webp" }] } }).openGraph?.images;
    expect(images("https://cdn/sm.webp 640w, https://cdn/md.webp 1280w, https://cdn/lg.webp 2048w")).toEqual([
      { url: "https://cdn/md.webp", alt: "A whiteboard" },
    ]);
    expect(images("https://cdn/sm.webp 640w, https://cdn/lg.webp 1000w")).toEqual([{ url: "https://cdn/lg.webp", alt: "A whiteboard" }]);
    expect(images(null)).toEqual([{ url: "https://cdn/lg.webp", alt: "A whiteboard" }]);
  });

  it("uses a link's image, unless there is none or a moderator hid it", () => {
    const preview = { imageUrl: "https://cdn/link.webp", title: "Elsewhere", siteName: null };
    expect(postMetadata({ ...post, media: link(preview) })).toMatchObject({
      openGraph: { images: [{ url: "https://cdn/link.webp" }] },
      twitter: { card: "summary_large_image" },
    });
    expect(postMetadata({ ...post, media: link({ ...preview, imageUrl: null }) }).openGraph?.images).toBeUndefined();
    expect(postMetadata({ ...post, media: link(null) }).openGraph?.images).toBeUndefined();
  });
});
