import { completeUploadAction, createUploadAction, getUploadStatusesAction } from "@/actions/media";
import { createUploader, UploadError, type UploadState } from "@aresocial/shared/composer";
import { callAction } from "@/lib/call-action";
import type { MediaPurpose } from "@aresocial/shared/validations/media";

/**
 * Browser side of the upload flow (see services/media.ts). The flow and its
 * shared status poller live in `@aresocial/shared/composer`, shared with the
 * app (#180); here the steps go through server actions and the bytes through
 * XHR, for upload progress.
 */

export { UploadError, type UploadState };

/** A server action's result, or its message as an `UploadError`. */
function unwrap<T>(result: { ok: true; data: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new UploadError(result.error);
  return result.data;
}

const uploader = createUploader<File>({
  describe: (file) => ({ type: file.type, size: file.size }),
  createUpload: async (input) => unwrap(await callAction(() => createUploadAction(input))),
  complete: async (id) => unwrap(await callAction(() => completeUploadAction(id))),
  statuses: async (ids) => unwrap(await callAction(() => getUploadStatusesAction(ids))),
  put: (ticket, file, signal, onProgress) =>
    // XHR rather than fetch: fetch has no upload progress.
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", ticket.uploadUrl);
      for (const [name, value] of Object.entries(ticket.headers)) xhr.setRequestHeader(name, value);
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
      xhr.onload = () =>
        xhr.status >= 200 && xhr.status < 300
          ? resolve()
          : reject(new UploadError("The file couldn't be uploaded. Please try again."));
      xhr.onerror = () => reject(new UploadError("Network error while uploading."));
      xhr.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));
      signal?.addEventListener("abort", () => xhr.abort(), { once: true });
      xhr.send(file);
    }),
});

export function uploadMedia(
  file: File,
  purpose: MediaPurpose,
  options: { onState?: (state: UploadState) => void; signal?: AbortSignal } = {}
): Promise<{ mediaId: string; url: string | null }> {
  return uploader.upload(file, purpose, options);
}
