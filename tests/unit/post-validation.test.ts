import { describe, expect, it } from "vitest";
import { CreatePostSchema, POST_LIMITS, UpdatePostSchema } from "@/lib/validations/post";
import { MEDIA_LIMITS } from "@/lib/validations/media";
import { EMPTY_DRAFT, draftProblem, draftToFormData, isDraftEmpty, type PostDraft } from "@/lib/post-draft";

const content = {
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: "Hello", marks: [{ type: "bold" }] }] }],
};
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const firstMessage = (r: { success: boolean; error?: { issues: { message: string }[] } }) => r.error?.issues[0]?.message;

describe("CreatePostSchema", () => {
  it("accepts editor JSON as a string (FormData) and derives the plain text body", () => {
    const r = CreatePostSchema.safeParse({ title: "  Hello  ", content: JSON.stringify(content) });
    expect(r.success && r.data).toEqual({ title: "Hello", content, body: "Hello", media: null, communityId: undefined });
  });

  it("accepts the JSON object itself", () => {
    const r = CreatePostSchema.safeParse({ title: "Hello", content });
    expect(r.success && r.data.body).toBe("Hello");
  });

  it("wraps plain text from clients without the editor", () => {
    const r = CreatePostSchema.safeParse({ title: "Hello", body: " World\nagain " });
    expect(r.success && r.data.content?.content).toHaveLength(2);
    expect(r.success && r.data.body).toBe("World\n\nagain");
  });

  it("allows a title-only post", () => {
    const r = CreatePostSchema.safeParse({ title: "Just a title" });
    expect(r.success && r.data).toMatchObject({ content: null, body: "", media: null });
  });

  it("rejects broken JSON, bad documents and over-long bodies", () => {
    expect(firstMessage(CreatePostSchema.safeParse({ title: "Hello", content: "{nope" }))).toBe("Post content is not valid.");
    expect(firstMessage(CreatePostSchema.safeParse({ title: "Hello", content: { type: "paragraph" } }))).toBe("Post content is not valid.");
    const long = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x".repeat(POST_LIMITS.bodyMax + 1) }] }] };
    expect(firstMessage(CreatePostSchema.safeParse({ title: "Hello", content: long }))).toBe("Post content is too long.");
  });

  it("validates the title as before", () => {
    expect(CreatePostSchema.safeParse({ title: "hi" }).success).toBe(false);
  });

  it("normalises link embeds and rejects unsafe ones", () => {
    const ok = CreatePostSchema.safeParse({ title: "Hello", media: JSON.stringify({ kind: "link", url: "example.com/a" }) });
    expect(ok.success && ok.data.media).toEqual({ kind: "link", url: "https://example.com/a" });

    const bad = CreatePostSchema.safeParse({ title: "Hello", media: { kind: "link", url: "javascript:alert(1)" } });
    expect(firstMessage(bad)).toBe("Enter a valid http(s) link.");
  });

  it("checks photo and video upload ids", () => {
    const ids = Array.from({ length: MEDIA_LIMITS.photosMax + 1 }, (_, n) => uuid(n));
    expect(CreatePostSchema.safeParse({ title: "Hello", media: { kind: "photos", uploadIds: ids.slice(0, 2) } }).success).toBe(true);
    expect(CreatePostSchema.safeParse({ title: "Hello", media: { kind: "photos", uploadIds: ids } }).success).toBe(false);
    expect(CreatePostSchema.safeParse({ title: "Hello", media: { kind: "video", uploadId: "nope" } }).success).toBe(false);
    expect(CreatePostSchema.safeParse({ title: "Hello", media: { kind: "gif" } }).success).toBe(false);
  });
});

describe("UpdatePostSchema", () => {
  it("ignores media and clears an emptied body", () => {
    const r = UpdatePostSchema.safeParse({ title: "Edited", media: { kind: "link", url: "https://x.y" } });
    expect(r.success && r.data).toEqual({ title: "Edited", content: null, body: "" });
  });
});

describe("post drafts", () => {
  const draft = (patch: Partial<PostDraft>): PostDraft => ({ ...EMPTY_DRAFT, title: "A title", ...patch });

  it("explains why a draft can't be posted", () => {
    expect(draftProblem(draft({ title: "x" }))).toMatch(/title/);
    expect(draftProblem(draft({ bodyLength: POST_LIMITS.bodyMax + 1 }))).toMatch(/too long/);
    expect(draftProblem(draft({ media: { kind: "link", url: "javascript:x" } }))).toMatch(/valid link/);
    const photos = draft({ media: { kind: "photos", photos: [{ id: "1", name: "a", file: null, previewUrl: "/a" }] } });
    expect(draftProblem(photos, { uploads: false })).toMatch(/coming soon/);
    expect(draftProblem(photos, { uploads: true })).toBeNull();
    expect(draftProblem(draft({}))).toBeNull();
  });

  it("builds the FormData the server actions read", () => {
    const fd = draftToFormData(
      draft({ title: " Hi there ", content: content as PostDraft["content"], media: { kind: "link", url: "example.com" } }),
      { communityId: "c1", skipped: undefined }
    );
    expect(fd.get("title")).toBe("Hi there");
    expect(JSON.parse(String(fd.get("content")))).toEqual(content);
    expect(JSON.parse(String(fd.get("media")))).toEqual({ kind: "link", url: "https://example.com" });
    expect(fd.get("communityId")).toBe("c1");
    expect(fd.has("skipped")).toBe(false);
  });

  it("knows an untouched draft", () => {
    expect(isDraftEmpty(EMPTY_DRAFT)).toBe(true);
    expect(isDraftEmpty({ ...EMPTY_DRAFT, media: { kind: "link", url: "" } })).toBe(false);
  });
});
