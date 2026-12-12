import { completeUploadAction, createUploadAction, getUploadStatusesAction } from "@/actions/media";
import { checkMediaFile, type MediaPurpose } from "@aresocial/shared/validations/media";
import type { UploadStatus } from "@/lib/services/media";

/**
 * Browser side of the upload flow (see services/media.ts):
 * ticket → PUT straight to storage (with progress) → complete → wait for
 * the worker. Every file shares one status poller, so a 20-photo post makes
 * one status request per tick instead of 20.
 */

export type UploadState =
  | { status: "uploading"; progress: number }
  | { status: "processing" }
  | { status: "ready"; mediaId: string; url: string | null }
  | { status: "failed"; error: string };

export class UploadError extends Error {}

const PROCESSING_TIMEOUT_MS = 2 * 60 * 1000;

export async function uploadMedia(
  file: File,
  purpose: MediaPurpose,
  { onState, signal }: { onState?: (state: UploadState) => void; signal?: AbortSignal } = {}
): Promise<{ mediaId: string; url: string | null }> {
  const problem = checkMediaFile(purpose, file);
  if (problem) throw new UploadError(problem);

  onState?.({ status: "uploading", progress: 0 });
  const ticket = await createUploadAction({ purpose, mimeType: file.type, size: file.size });
  if (!ticket.ok) throw new UploadError(ticket.error);
  signal?.throwIfAborted();

  await putFile(ticket.data.uploadUrl, ticket.data.headers, file, signal, (progress) =>
    onState?.({ status: "uploading", progress })
  );

  onState?.({ status: "processing" });
  const completed = await completeUploadAction(ticket.data.id);
  if (!completed.ok) throw new UploadError(completed.error);

  const final = completed.data.status === "processing" || completed.data.status === "pending"
    ? await waitForUpload(ticket.data.id, signal)
    : completed.data;
  if (final.status !== "ready") throw new UploadError(final.error ?? "Upload failed.");
  return { mediaId: final.id, url: final.url };
}

function putFile(
  url: string,
  headers: Record<string, string>,
  file: File,
  signal: AbortSignal | undefined,
  onProgress: (fraction: number) => void
): Promise<void> {
  // XHR rather than fetch: fetch has no upload progress.
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new UploadError("The file couldn't be uploaded. Please try again."));
    xhr.onerror = () => reject(new UploadError("Network error while uploading."));
    xhr.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(file);
  });
}

/* ── Shared status poller ────────────────────────────────────────────────── */

type Waiter = { resolve: (s: UploadStatus) => void; reject: (e: unknown) => void; deadline: number };

const waiters = new Map<string, Waiter>();
let timer: ReturnType<typeof setTimeout> | null = null;
let delay = 800;

function waitForUpload(id: string, signal?: AbortSignal): Promise<UploadStatus> {
  return new Promise((resolve, reject) => {
    waiters.set(id, { resolve, reject, deadline: Date.now() + PROCESSING_TIMEOUT_MS });
    signal?.addEventListener(
      "abort",
      () => {
        waiters.delete(id);
        reject(new DOMException("Upload cancelled", "AbortError"));
      },
      { once: true }
    );
    delay = 800;
    schedule();
  });
}

function schedule() {
  if (timer || waiters.size === 0) return;
  timer = setTimeout(tick, delay);
}

async function tick() {
  timer = null;
  const ids = [...waiters.keys()];
  if (!ids.length) return;
  try {
    const result = await getUploadStatusesAction(ids);
    if (result.ok) {
      for (const status of result.data) {
        if (status.status === "ready" || status.status === "failed") {
          waiters.get(status.id)?.resolve(status);
          waiters.delete(status.id);
        }
      }
    }
  } catch {
    // Network blip: try again on the next tick.
  }
  const now = Date.now();
  for (const [id, w] of waiters) {
    if (now > w.deadline) {
      w.reject(new UploadError("Processing is taking too long. Please try again."));
      waiters.delete(id);
    }
  }
  // Back off gently while things are still processing.
  delay = Math.min(delay * 1.5, 4000);
  schedule();
}
