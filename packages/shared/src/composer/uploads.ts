import type { LinkPreviewState, UploadStatus, UploadTicket } from "../api";
import type { LinkPreview } from "../posts";
import { checkMediaFile, type MediaPurpose } from "../validations/media";
import type { UploadState } from "./draft";

/**
 * The composer's background work, shared by the web and the app (#180):
 * photo uploads and link previews. Each platform passes its transport (the
 * web's server actions, the app's API client) and its way of sending bytes.
 */

export class UploadError extends Error {}

export type UploadTransport<F> = {
  /** Type and size of a picked file, for the shared checks. */
  describe: (file: F) => { type: string; size: number };
  createUpload: (input: { purpose: MediaPurpose; mimeType: string; size: number }) => Promise<UploadTicket>;
  /** Sends the bytes to `ticket.uploadUrl` with `ticket.headers`, reporting progress from 0 to 1. */
  put: (ticket: UploadTicket, file: F, signal: AbortSignal | undefined, onProgress: (fraction: number) => void) => Promise<void>;
  complete: (id: string) => Promise<UploadStatus>;
  statuses: (ids: string[]) => Promise<UploadStatus[]>;
  /** Timers, replaceable in tests. */
  setTimeout?: (fn: () => void, ms: number) => unknown;
  now?: () => number;
};

const PROCESSING_TIMEOUT_MS = 2 * 60 * 1000;

/** The upload was cancelled (the photo was removed or the composer closed). */
export const isAbort = (error: unknown) => error instanceof Error && error.name === "AbortError";

function abortError() {
  const error = new Error("Upload cancelled");
  error.name = "AbortError";
  return error;
}

/**
 * Ticket → bytes straight to storage (with progress) → complete → wait for
 * the media worker. Every file shares one status poller, so a 20-photo post
 * makes one status request per tick instead of 20.
 */
export function createUploader<F>(transport: UploadTransport<F>) {
  const later = transport.setTimeout ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const now = transport.now ?? Date.now;

  type Waiter = { resolve: (s: UploadStatus) => void; reject: (e: unknown) => void; deadline: number };
  const waiters = new Map<string, Waiter>();
  let ticking = false;
  let delay = 800;

  function waitForUpload(id: string, signal?: AbortSignal): Promise<UploadStatus> {
    return new Promise((resolve, reject) => {
      waiters.set(id, { resolve, reject, deadline: now() + PROCESSING_TIMEOUT_MS });
      signal?.addEventListener(
        "abort",
        () => {
          waiters.delete(id);
          reject(abortError());
        },
        { once: true }
      );
      delay = 800;
      schedule();
    });
  }

  function schedule() {
    if (ticking || waiters.size === 0) return;
    ticking = true;
    later(() => void tick(), delay);
  }

  async function tick() {
    ticking = false;
    const ids = [...waiters.keys()];
    if (!ids.length) return;
    try {
      for (const status of await transport.statuses(ids)) {
        if (status.status === "ready" || status.status === "failed") {
          waiters.get(status.id)?.resolve(status);
          waiters.delete(status.id);
        }
      }
    } catch {
      // Network blip: try again on the next tick.
    }
    const at = now();
    for (const [id, w] of waiters) {
      if (at > w.deadline) {
        w.reject(new UploadError("Processing is taking too long. Please try again."));
        waiters.delete(id);
      }
    }
    // Back off gently while things are still processing.
    delay = Math.min(delay * 1.5, 4000);
    schedule();
  }

  /** Errors from the transport become `UploadError`s with the server's message. */
  async function step<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (error instanceof UploadError || isAbort(error)) throw error;
      throw new UploadError(error instanceof Error && error.message ? error.message : "Upload failed.");
    }
  }

  async function upload(
    file: F,
    purpose: MediaPurpose,
    { onState, signal }: { onState?: (state: UploadState) => void; signal?: AbortSignal } = {}
  ): Promise<{ mediaId: string; url: string | null }> {
    const described = transport.describe(file);
    const problem = checkMediaFile(purpose, described);
    if (problem) throw new UploadError(problem);

    onState?.({ status: "uploading", progress: 0 });
    const ticket = await step(() => transport.createUpload({ purpose, mimeType: described.type, size: described.size }));
    if (signal?.aborted) throw abortError();

    await step(() => transport.put(ticket, file, signal, (progress) => onState?.({ status: "uploading", progress })));

    onState?.({ status: "processing" });
    const completed = await step(() => transport.complete(ticket.id));
    const final =
      completed.status === "processing" || completed.status === "pending" ? await waitForUpload(ticket.id, signal) : completed;
    if (final.status !== "ready") throw new UploadError(final.error ?? "Upload failed.");
    return { mediaId: final.id, url: final.url };
  }

  return { upload };
}

export type Uploader<F> = ReturnType<typeof createUploader<F>>;

/* ── Link previews ──────────────────────────────────────────────────────── */

export type LinkPreviewLookup =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; preview: LinkPreview }
  /** No preview for this link (failed, blocked, nothing to show, or signed out). */
  | { status: "none" };

/** How long to wait after typing stops before asking for a preview. */
export const LINK_PREVIEW_DEBOUNCE_MS = 600;
/** Poll delays while the worker fetches; about 25 seconds in all. */
const POLL_DELAYS = [700, 1000, 1000, 1500, 1500, 2000, 2000, 3000, 3000, 3000, 3000, 3000];

/**
 * Asks for a link's preview, then polls until the media worker has fetched
 * it (#104). `request` and `get` throw on failure. Stops early when
 * `cancelled()` turns true; the result then doesn't matter.
 */
export async function lookupLinkPreview(
  url: string,
  {
    request,
    get,
    wait,
    cancelled,
  }: {
    request: (url: string) => Promise<LinkPreviewState>;
    get: (id: string) => Promise<LinkPreviewState>;
    wait: (ms: number) => Promise<void>;
    cancelled: () => boolean;
  }
): Promise<LinkPreviewLookup> {
  try {
    let state = await request(url);
    for (let i = 0; !cancelled() && state.status === "pending" && i < POLL_DELAYS.length; i++) {
      await wait(POLL_DELAYS[i]);
      if (cancelled()) break;
      state = await get(state.id);
    }
    return state.status === "ready" && state.preview ? { status: "ready", preview: state.preview } : { status: "none" };
  } catch {
    return { status: "none" };
  }
}
