import { describe, expect, it } from "vitest";
import { EMPTY_DRAFT, savedDraftToFormData } from "@/lib/post-draft";

/** Saving a changed draft over the post its first try created (#369). */
describe("savedDraftToFormData", () => {
  it("always sends the media: the saved post may have some that was removed since", () => {
    const text = savedDraftToFormData({ ...EMPTY_DRAFT, title: "Exam tips" }, { postId: "p1", flairId: "" });
    expect([text.get("title"), text.get("media"), text.get("postId"), text.get("flairId")]).toEqual(["Exam tips", "null", "p1", ""]);

    const link = savedDraftToFormData({ ...EMPTY_DRAFT, title: "Exam tips", media: { kind: "link", url: "https://example.com" } }, { postId: "p1" });
    expect(JSON.parse(link.get("media") as string)).toMatchObject({ kind: "link", url: "https://example.com" });
  });

  it("never clears the saved post's media for a video it can't send (#445)", () => {
    const video = { id: "v", name: "clip.mp4", file: null, previewUrl: "blob:v" };
    expect(() => savedDraftToFormData({ ...EMPTY_DRAFT, title: "Exam tips", media: { kind: "video", video } }, { postId: "p1" })).toThrow(
      "Videos can't be sent yet"
    );
  });
});
