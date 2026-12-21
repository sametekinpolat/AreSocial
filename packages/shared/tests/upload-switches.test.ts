import { describe, expect, it } from "vitest";
import { EMPTY_DRAFT, draftProblem, type PostDraft, type UploadState } from "../src/composer";
import {
  DEFAULT_UPLOAD_SWITCHES,
  UploadSwitchInputSchema,
  uploadBadge,
  uploadKindFor,
  uploadNotice,
  uploadsAllowed,
  type UploadSwitches,
} from "../src/upload-switches";

const switches = (photos: UploadSwitches["photos"]["state"], video: UploadSwitches["video"]["state"], message: string | null = null) => ({
  photos: { state: photos, message },
  video: { state: video, message },
});

describe("upload switches (#331)", () => {
  it("defaults to photos on and video off", () => {
    expect(uploadsAllowed(DEFAULT_UPLOAD_SWITCHES, "photos")).toBe(true);
    expect(uploadsAllowed(DEFAULT_UPLOAD_SWITCHES, "video")).toBe(false);
  });

  it("puts avatars and banners under the photo switch", () => {
    expect(uploadKindFor("POST_IMAGE")).toBe("photos");
    expect(uploadKindFor("AVATAR")).toBe("photos");
    expect(uploadKindFor("BANNER")).toBe("photos");
    expect(uploadKindFor("POST_VIDEO")).toBe("video");
  });

  it("explains each state, says what still works, and adds the moderator's message", () => {
    expect(uploadNotice(switches("on", "on"), "photos")).toBeNull();
    expect(uploadNotice(switches("maintenance", "on"), "photos")).toBe("Photo uploads are paused for maintenance. Video still works.");
    expect(uploadNotice(switches("on", "maintenance"), "video")).toBe("Video uploads are paused for maintenance. Photos still work.");
    expect(uploadNotice(switches("maintenance", "maintenance", "Back by 18:00."), "photos")).toBe(
      "Photo uploads are paused for maintenance. Back by 18:00."
    );
    expect(uploadNotice(switches("off", "on"), "photos")).toBe("Photo uploads aren't available right now.");
    expect(uploadNotice(switches("on", "off"), "video")).toBe("Video posts are coming soon.");
  });

  it("labels the picker buttons", () => {
    expect(uploadBadge(switches("on", "on"), "photos")).toBeUndefined();
    expect(uploadBadge(switches("maintenance", "on"), "photos")).toBe("Paused");
    expect(uploadBadge(switches("on", "off"), "video")).toBe("Soon");
    expect(uploadBadge(switches("off", "on"), "photos")).toBe("Unavailable");
  });

  it("validates a moderator's change and stores a blank message as none", () => {
    expect(UploadSwitchInputSchema.parse({ kind: "video", state: "maintenance", message: "  " })).toEqual({
      kind: "video",
      state: "maintenance",
      message: null,
    });
    expect(UploadSwitchInputSchema.safeParse({ kind: "audio", state: "on" }).success).toBe(false);
    expect(UploadSwitchInputSchema.safeParse({ kind: "photos", state: "paused" }).success).toBe(false);
    expect(UploadSwitchInputSchema.safeParse({ kind: "photos", state: "off", message: "x".repeat(201) }).success).toBe(false);
  });

  describe("drafts", () => {
    const photo = (upload: UploadState | undefined, file: string | null = "file") => ({ id: "a", name: "a", file, previewUrl: "a", upload });
    const draft = (photos: ReturnType<typeof photo>[]): PostDraft<string> => ({ ...EMPTY_DRAFT, title: "A title", media: { kind: "photos", photos } });
    const paused = switches("maintenance", "off");

    it("blocks photos that still need uploading while photos are paused", () => {
      expect(draftProblem(draft([photo(undefined)]), { switches: paused })).toBe("Photo uploads are paused for maintenance.");
      expect(draftProblem(draft([photo({ status: "failed", error: "x" })]), { switches: paused })).toMatch(/paused/);
    });

    it("lets uploads under way finish, and keeps photos already on the post", () => {
      expect(draftProblem(draft([photo({ status: "ready", mediaId: "m", url: null })]), { switches: paused })).toBeNull();
      expect(draftProblem(draft([photo({ status: "processing" })]), { switches: paused })).toBe(
        "Wait for your photos to finish uploading."
      );
      expect(draftProblem(draft([photo(undefined, null)]), { switches: paused })).toBeNull();
    });
  });
});
