import { describe, expect, it } from "vitest";
import type { UploadStatus, UploadTicket } from "../src/api";
import {
  EMPTY_DRAFT,
  UploadError,
  createUploader,
  draftPayload,
  draftProblem,
  draftSnapshot,
  editPayload,
  isDraftEmpty,
  lookupLinkPreview,
  postMediaToDraft,
  type PostDraft,
  type UploadState,
} from "../src/composer";
import { DEFAULT_UPLOAD_SWITCHES } from "../src/upload-switches";
import { BODY_LOST_MESSAGE } from "../src/validations/post";

const doc = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Hi" }] }] } as const;
const draft = (patch: Partial<PostDraft<string>> = {}): PostDraft<string> => ({ ...EMPTY_DRAFT, title: "A title", ...patch });
const photo = (id: string, upload: UploadState, file: string | null = "file") => ({ id, name: id, file, previewUrl: id, upload });

describe("post draft", () => {
  it("knows when there's nothing to lose", () => {
    expect(isDraftEmpty(EMPTY_DRAFT)).toBe(true);
    expect(isDraftEmpty({ ...EMPTY_DRAFT, title: "  " })).toBe(true);
    expect(isDraftEmpty(draft())).toBe(false);
  });

  it("counts every change its author makes, and nothing else (#368)", () => {
    const uploading: UploadState = { status: "uploading", progress: 0.2 };
    const ready: UploadState = { status: "ready", mediaId: "m1", url: null };
    const photos = (...list: ReturnType<typeof photo>[]) => draft({ media: { kind: "photos", photos: list } });
    const link = (patch: object) => draft({ media: { kind: "link", url: "https://a.io", ...patch } });
    const same = (a: PostDraft<string>, b: PostDraft<string>) => draftSnapshot(a) === draftSnapshot(b);

    expect(same(draft(), draft({ title: " A title  " }))).toBe(true);
    expect(same(draft(), draft({ title: "Another" }))).toBe(false);
    expect(same(draft(), draft({ content: doc as never, bodyLength: 2 }))).toBe(false);
    // A photo counts while it's still uploading, and finishing isn't a change.
    expect(same(draft(), photos(photo("a", uploading)))).toBe(false);
    expect(same(photos(photo("a", uploading)), photos(photo("a", ready)))).toBe(true);
    expect(same(photos(photo("a", ready)), photos({ ...photo("a", ready), caption: "Sunset" } as never))).toBe(false);
    expect(same(photos(photo("a", ready), photo("b", ready)), photos(photo("b", ready), photo("a", ready)))).toBe(false);
    // The preview arrives by itself; removing it is the author's choice.
    expect(same(link({}), link({ preview: null }))).toBe(true);
    expect(same(link({}), link({ noPreview: true }))).toBe(false);
    // A video can't be sent yet, but closing would still lose it.
    const video = draft({ media: { kind: "video", video: { id: "v", name: "clip.mp4", file: "file", previewUrl: "v" } } });
    expect(same(draft(), video)).toBe(false);
  });

  it("says why it can't be posted yet", () => {
    expect(draftProblem(draft({ title: "Hi" }))).toBe("Give your post a title (at least 3 characters).");
    expect(draftProblem(draft({ bodyLength: 2001 }))).toBe("Post content is too long.");
    expect(draftProblem(draft({ bodyLength: 4, content: null }))).toBe(BODY_LOST_MESSAGE);
    expect(draftProblem(draft({ media: { kind: "link", url: "not a link" } }))).toBe("Enter a valid link to embed.");
    expect(draftProblem(draft({ media: { kind: "photos", photos: [photo("a", { status: "uploading", progress: 0.5 })] } }))).toBe(
      "Wait for your photos to finish uploading."
    );
    expect(draftProblem(draft({ media: { kind: "photos", photos: [photo("a", { status: "failed", error: "x" })] } }))).toBe(
      "Some photos failed to upload. Retry or remove them to continue."
    );
    expect(draftProblem(draft({ content: doc as never, bodyLength: 2 }))).toBeNull();
  });

  it("never leaves out a video it can't send, whatever the switch says (#445)", () => {
    const video = draft({ media: { kind: "video", video: { id: "v", name: "clip.mp4", file: "file", previewUrl: "v" } } });
    const switches = (state: "on" | "maintenance") => ({ switches: { ...DEFAULT_UPLOAD_SWITCHES, video: { state, message: null } } });
    expect(draftProblem(video)).toBe("Video posts are coming soon.");
    expect(draftProblem(video, switches("on"))).toBe("Video posts are coming soon.");
    expect(draftProblem(video, switches("maintenance"))).toBe("Video uploads are paused for maintenance. Photos still work.");
    expect(draftProblem(video, { uploads: true })).toBeNull(); // styleguide preview

    expect(() => draftPayload(video)).toThrow("Videos can't be sent yet");
    const link = postMediaToDraft<string>({ kind: "link", url: "https://a.io", preview: null });
    expect(() => editPayload(video, link)).toThrow("Videos can't be sent yet");
  });

  it("sends ready photos by upload id, with captions, and links normalized", () => {
    const photos = draft({
      media: {
        kind: "photos",
        photos: [
          { ...photo("local-1", { status: "ready", mediaId: "m1", url: null }), caption: " Sunset " },
          photo("local-2", { status: "ready", mediaId: "m2", url: null }),
        ],
      },
    });
    expect(draftPayload(photos)).toEqual({ title: "A title", bodyLength: 0, media: { kind: "photos", uploadIds: ["m1", "m2"], captions: ["Sunset", ""] } });
    expect(draftPayload(draft({ media: { kind: "link", url: "example.com", noPreview: true } })).media).toEqual({
      kind: "link",
      url: "https://example.com",
      preview: false,
    });
  });

  it("sends media on edit only when it changed", () => {
    const initial = postMediaToDraft<string>({ kind: "link", url: "https://a.io", preview: null });
    expect(editPayload(draft({ media: initial }), initial)).not.toHaveProperty("media");
    expect(editPayload(draft({ media: null }), initial).media).toBeNull();
    expect(editPayload(draft({ media: { kind: "link", url: "https://b.io" } }), initial).media).toMatchObject({ url: "https://b.io" });
  });

  it("keeps a preview a moderator hid switched off and locked (#104)", () => {
    const initial = postMediaToDraft<string>({ kind: "link", url: "https://a.io", preview: null, previewHiddenByModerator: true });
    expect(initial).toEqual({ kind: "link", url: "https://a.io", preview: null, noPreview: true, previewLocked: true });
    expect(editPayload(draft({ media: initial }), initial)).not.toHaveProperty("media");
  });
});

describe("uploader", () => {
  function setup(statusSequence: UploadStatus["status"][]) {
    const calls: string[] = [];
    const timers: (() => void)[] = [];
    let polls = 0;
    const status = (s: UploadStatus["status"]): UploadStatus => ({ id: "up-1", status: s, url: s === "ready" ? "https://cdn/x" : null, width: null, height: null, error: s === "failed" ? "Bad image." : null });
    const uploader = createUploader<{ type: string; size: number }>({
      describe: (f) => f,
      createUpload: async (input) => {
        calls.push(`ticket ${input.mimeType} ${input.size}`);
        return { id: "up-1", uploadUrl: "https://s3/x", headers: {}, expiresIn: 60 } satisfies UploadTicket;
      },
      put: async (_t, _f, _s, onProgress) => {
        calls.push("put");
        onProgress(0.5);
      },
      complete: async () => {
        calls.push("complete");
        return status("processing");
      },
      statuses: async () => {
        calls.push("poll");
        return [status(statusSequence[Math.min(polls++, statusSequence.length - 1)])];
      },
      setTimeout: (fn) => timers.push(fn),
    });
    const flush = async () => {
      while (timers.length) {
        timers.shift()!();
        await new Promise((r) => setTimeout(r, 0));
      }
    };
    return { uploader, calls, flush };
  }

  it("uploads, waits for processing and reports each state", async () => {
    const { uploader, calls, flush } = setup(["processing", "ready"]);
    const states: UploadState[] = [];
    const done = uploader.upload({ type: "image/png", size: 100 }, "POST_IMAGE", { onState: (s) => states.push(s) });
    await new Promise((r) => setTimeout(r, 0));
    await flush();
    expect(await done).toEqual({ mediaId: "up-1", url: "https://cdn/x" });
    expect(calls).toEqual(["ticket image/png 100", "put", "complete", "poll", "poll"]);
    expect(states).toEqual([{ status: "uploading", progress: 0 }, { status: "uploading", progress: 0.5 }, { status: "processing" }]);
  });

  it("refuses files the rules don't allow, before any request", async () => {
    const { uploader, calls } = setup(["ready"]);
    await expect(uploader.upload({ type: "image/svg+xml", size: 10 }, "POST_IMAGE")).rejects.toBeInstanceOf(UploadError);
    expect(calls).toEqual([]);
  });

  it("passes on why processing failed", async () => {
    const { uploader, flush } = setup(["failed"]);
    const done = expect(uploader.upload({ type: "image/png", size: 100 }, "POST_IMAGE")).rejects.toThrow("Bad image.");
    await new Promise((r) => setTimeout(r, 0));
    await flush();
    await done;
  });
});

describe("link preview lookup", () => {
  const ready = { id: "p", status: "ready" as const, preview: { imageUrl: null, title: "Title", siteName: "Site" } };
  it("polls until the preview is ready", async () => {
    let gets = 0;
    const result = await lookupLinkPreview("https://a.io", {
      request: async () => ({ id: "p", status: "pending", preview: null }),
      get: async () => (++gets < 2 ? { id: "p", status: "pending", preview: null } : ready),
      wait: async () => {},
      cancelled: () => false,
    });
    expect(result).toEqual({ status: "ready", preview: ready.preview });
    expect(gets).toBe(2);
  });

  it("has no preview when the request fails", async () => {
    const result = await lookupLinkPreview("https://a.io", {
      request: async () => {
        throw new Error("Rate limited");
      },
      get: async () => ready,
      wait: async () => {},
      cancelled: () => false,
    });
    expect(result).toEqual({ status: "none" });
  });
});
