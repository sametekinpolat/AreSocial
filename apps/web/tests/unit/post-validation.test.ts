import { describe, expect, it } from "vitest";
import { BODY_LOST_MESSAGE, COMMENT_LIMITS, CreatePostSchema, POST_LIMITS, UpdatePostSchema } from "@aresocial/shared/validations/post";
import { MEDIA_LIMITS } from "@aresocial/shared/validations/media";
import { MAX_BODY_BYTES, POST_BODY_LIMIT } from "@/lib/api/respond";
import { moveById } from "@/hooks/use-sortable";
import { EMPTY_DRAFT, draftProblem, draftToFormData, isDraftEmpty, type PostDraft } from "@/lib/post-draft";

const content = {
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: "Hello", marks: [{ type: "bold" }] }] }],
};
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const firstMessage = (r: { success: boolean; error?: { issues: { message: string }[] } }) => r.error?.issues[0]?.message;

describe("CreatePostSchema", () => {
  it("accepts editor JSON as a string (FormData) and derives the plain text body", () => {
    const r = CreatePostSchema.safeParse({ communityId: "c1", title: "  Hello  ", content: JSON.stringify(content) });
    expect(r.success && r.data).toEqual({ title: "Hello", content, body: "Hello", previewText: null, media: null, communityId: "c1", flairId: null });
  });

  it("needs a community (#195)", () => {
    for (const communityId of [undefined, "", "   "]) {
      expect(firstMessage(CreatePostSchema.safeParse({ title: "Hello", communityId }))).toBe("Pick a community to post in.");
    }
  });

  it("accepts the JSON object itself", () => {
    const r = CreatePostSchema.safeParse({ communityId: "c1", title: "Hello", content });
    expect(r.success && r.data.body).toBe("Hello");
  });

  it("wraps plain text from clients without the editor", () => {
    const r = CreatePostSchema.safeParse({ communityId: "c1", title: "Hello", body: " World\nagain " });
    expect(r.success && r.data.content?.content).toHaveLength(2);
    expect(r.success && r.data.body).toBe("World\n\nagain");
  });

  it("allows a title-only post", () => {
    const r = CreatePostSchema.safeParse({ communityId: "c1", title: "Just a title" });
    expect(r.success && r.data).toMatchObject({ content: null, body: "", media: null });
  });

  it("rejects broken JSON, bad documents and over-long bodies", () => {
    expect(firstMessage(CreatePostSchema.safeParse({ communityId: "c1", title: "Hello", content: "{nope" }))).toBe("Post content is not valid.");
    expect(firstMessage(CreatePostSchema.safeParse({ communityId: "c1", title: "Hello", content: { type: "paragraph" } }))).toBe("Post content is not valid.");
    const long = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x".repeat(POST_LIMITS.bodyMax + 1) }] }] };
    expect(firstMessage(CreatePostSchema.safeParse({ communityId: "c1", title: "Hello", content: long }))).toBe("Post content is too long.");
  });

  it("saves the body without blank space (#443)", () => {
    const code = (text: string) => ({ type: "codeBlock", attrs: { language: null }, content: [{ type: "text", text }] });
    const messy = { type: "doc", content: [...content.content, code("\n".repeat(5000)), { type: "paragraph" }] };
    for (const r of [CreatePostSchema.safeParse({ communityId: "c1", title: "Hello", content: messy }), UpdatePostSchema.safeParse({ title: "Hello", content: messy })]) {
      expect(r.success && r.data).toMatchObject({ content, body: "Hello" });
    }
    const blank = CreatePostSchema.safeParse({ communityId: "c1", title: "Hello", content: { type: "doc", content: [code("\n\n")] } });
    expect(blank.success && blank.data).toMatchObject({ content: null, body: "" });
  });

  it("limits the size of the document like the API's request limit (#443)", () => {
    expect(POST_LIMITS.contentMaxBytes).toBe(POST_BODY_LIMIT.maxBodyBytes);
    expect(COMMENT_LIMITS.contentMaxBytes).toBe(MAX_BODY_BYTES);
    const link = (i: number) => ({ type: "text", text: `${i} `, marks: [{ type: "link", attrs: { href: `https://example.com/${"x".repeat(1900)}` } }] });
    const links = (n: number) => ({ type: "doc", content: [{ type: "paragraph", content: Array.from({ length: n }, (_, i) => link(i)) }] });
    expect(CreatePostSchema.safeParse({ communityId: "c1", title: "Hello", content: links(60) }).success).toBe(true);
    expect(firstMessage(CreatePostSchema.safeParse({ communityId: "c1", title: "Hello", content: links(70) }))).toBe(POST_BODY_LIMIT.tooLargeMessage);
  });

  it("validates the title as before", () => {
    expect(CreatePostSchema.safeParse({ communityId: "c1", title: "hi" }).success).toBe(false);
  });

  it("normalises link embeds and rejects unsafe ones", () => {
    const ok = CreatePostSchema.safeParse({ communityId: "c1", title: "Hello", media: JSON.stringify({ kind: "link", url: "example.com/a" }) });
    expect(ok.success && ok.data.media).toEqual({ kind: "link", url: "https://example.com/a" });

    const bad = CreatePostSchema.safeParse({ communityId: "c1", title: "Hello", media: { kind: "link", url: "javascript:alert(1)" } });
    expect(firstMessage(bad)).toBe("Enter a valid http(s) link.");
  });

  it("checks photo and video upload ids", () => {
    const ids = Array.from({ length: MEDIA_LIMITS.photosMax + 1 }, (_, n) => uuid(n));
    expect(CreatePostSchema.safeParse({ communityId: "c1", title: "Hello", media: { kind: "photos", uploadIds: ids.slice(0, 2) } }).success).toBe(true);
    expect(CreatePostSchema.safeParse({ communityId: "c1", title: "Hello", media: { kind: "photos", uploadIds: ids } }).success).toBe(false);
    expect(CreatePostSchema.safeParse({ communityId: "c1", title: "Hello", media: { kind: "video", uploadId: "nope" } }).success).toBe(false);
    expect(CreatePostSchema.safeParse({ communityId: "c1", title: "Hello", media: { kind: "gif" } }).success).toBe(false);
  });

  it("takes one optional caption per photo, trimmed and capped at 180", () => {
    const ids = [uuid(1), uuid(2)];
    const parse = (captions: unknown) => CreatePostSchema.safeParse({ communityId: "c1", title: "Hello", media: { kind: "photos", uploadIds: ids, captions } });
    const ok = parse(["  A dog on a beach ", ""]);
    expect(ok.success && ok.data.media).toEqual({ kind: "photos", uploadIds: ids, captions: ["A dog on a beach", ""] });
    expect(parse(undefined).success).toBe(true);
    expect(MEDIA_LIMITS.captionMax).toBe(180);
    expect(parse(["x".repeat(180), ""]).success).toBe(true);
    expect(firstMessage(parse(["only one"]))).toBe("Captions don't match the photos.");
    expect(firstMessage(parse(["x".repeat(181), ""]))).toMatch(/at most 180/);
  });
});

describe("lost post bodies (#141)", () => {
  it("refuses a post whose body went missing when the editor had text", () => {
    for (const Schema of [CreatePostSchema, UpdatePostSchema]) {
      expect(firstMessage(Schema.safeParse({ communityId: "c1", title: "Hello", bodyLength: "94" }))).toBe(BODY_LOST_MESSAGE);
      const empty = { type: "doc", content: [{ type: "paragraph" }] };
      expect(firstMessage(Schema.safeParse({ communityId: "c1", title: "Hello", content: JSON.stringify(empty), bodyLength: 5 }))).toBe(BODY_LOST_MESSAGE);
    }
  });

  it("still takes title-only posts and bodies that arrived", () => {
    expect(CreatePostSchema.safeParse({ communityId: "c1", title: "Hello", bodyLength: "0" }).success).toBe(true);
    expect(CreatePostSchema.safeParse({ communityId: "c1", title: "Hello" }).success).toBe(true);
    const r = CreatePostSchema.safeParse({ communityId: "c1", title: "Hello", content: JSON.stringify(content), bodyLength: "5" });
    expect(r.success && r.data.body).toBe("Hello");
    expect(r.success && "bodyLength" in r.data).toBe(false);
  });
});

describe("UpdatePostSchema", () => {
  it("leaves media alone unless it is sent, and takes null to remove it", () => {
    const parse = (media?: unknown) => UpdatePostSchema.safeParse({ title: "Edited", ...(media === undefined ? {} : { media }) });
    const untouched = parse();
    expect(untouched.success && untouched.data).toEqual({ title: "Edited", content: null, body: "", previewText: null, media: undefined });
    const removed = parse("null");
    expect(removed.success && removed.data.media).toBeNull();
    const link = parse(JSON.stringify({ kind: "link", url: "x.y" }));
    expect(link.success && link.data.media).toEqual({ kind: "link", url: "https://x.y" });
    expect(parse({ kind: "photos", uploadIds: [] }).success).toBe(false);
  });
});

describe("post drafts", () => {
  const draft = (patch: Partial<PostDraft>): PostDraft => ({ ...EMPTY_DRAFT, title: "A title", ...patch });

  it("explains why a draft can't be posted", () => {
    expect(draftProblem(draft({ title: "x" }))).toMatch(/title/);
    expect(draftProblem(draft({ bodyLength: POST_LIMITS.bodyMax + 1 }))).toMatch(/too long/);
    expect(draftProblem(draft({ media: { kind: "link", url: "javascript:x" } }))).toMatch(/valid link/);
    const picked = draft({ media: { kind: "photos", photos: [{ id: "1", name: "a", file: new File([], "a.png"), previewUrl: "/a" }] } });
    expect(draftProblem(picked, { uploads: false })).toMatch(/aren't available/);
    // Photos already on the post (editing) need no upload, so a closed switch doesn't block them.
    const existing = draft({ media: { kind: "photos", photos: [{ id: "1", name: "a", file: null, previewUrl: "/a" }] } });
    expect(draftProblem(existing, { uploads: false })).toBeNull();
    expect(draftProblem(draft({}))).toBeNull();
    expect(draftProblem(draft({ bodyLength: 12, content: null }))).toBe(BODY_LOST_MESSAGE);
  });

  it("builds the FormData the server actions read", () => {
    const fd = draftToFormData(
      draft({ title: " Hi there ", content: content as PostDraft["content"], media: { kind: "link", url: "example.com" } }),
      { communityId: "c1", skipped: undefined }
    );
    expect(fd.get("title")).toBe("Hi there");
    expect(JSON.parse(String(fd.get("content")))).toEqual(content);
    expect(JSON.parse(String(fd.get("media")))).toEqual({ kind: "link", url: "https://example.com", preview: true });
    expect(fd.get("communityId")).toBe("c1");
    expect(fd.has("skipped")).toBe(false);
    expect(draftToFormData(draft({ content: content as PostDraft["content"], bodyLength: 5 })).get("bodyLength")).toBe("5");
    expect(draftToFormData(draft({})).get("bodyLength")).toBe("0");
  });

  it("sends photos in their current order with their captions", () => {
    const photo = (id: string, mediaId: string, caption?: string) => ({
      id,
      name: id,
      file: null,
      previewUrl: `/${id}`,
      upload: { status: "ready" as const, mediaId, url: null },
      caption,
    });
    const fd = draftToFormData(draft({ media: { kind: "photos", photos: [photo("b", "m2", " Second "), photo("a", "m1")] } }));
    expect(JSON.parse(String(fd.get("media")))).toEqual({ kind: "photos", uploadIds: ["m2", "m1"], captions: ["Second", ""] });
  });

  it("asks to retry or remove failed photos, and checks caption length", () => {
    const failed = { id: "1", name: "a", file: new File(["x"], "a.jpg"), previewUrl: "/a", upload: { status: "failed" as const, error: "x" } };
    expect(draftProblem(draft({ media: { kind: "photos", photos: [failed] } }), { uploads: true })).toMatch(/Retry or remove/);
    const long = { id: "1", name: "a", file: null, previewUrl: "/a", caption: "x".repeat(MEDIA_LIMITS.captionMax + 1) };
    expect(draftProblem(draft({ media: { kind: "photos", photos: [long] } }), { uploads: true })).toMatch(/caption/);
  });

  it("knows an untouched draft", () => {
    expect(isDraftEmpty(EMPTY_DRAFT)).toBe(true);
    expect(isDraftEmpty({ ...EMPTY_DRAFT, media: { kind: "link", url: "" } })).toBe(false);
  });
});

describe("moveById", () => {
  const list = ["a", "b", "c", "d"].map((id) => ({ id }));
  const ids = (l: { id: string }[]) => l.map((x) => x.id).join("");

  it("moves an item to a new index without touching the original", () => {
    expect(ids(moveById(list, "a", 2))).toBe("bcad");
    expect(ids(moveById(list, "d", 0))).toBe("dabc");
    expect(ids(moveById(list, "b", 99))).toBe("acdb");
    expect(ids(moveById(list, "c", -5))).toBe("cabd");
    expect(ids(moveById(list, "zz", 0))).toBe("abcd");
    expect(ids(list)).toBe("abcd");
  });
});
