"use client";

import { useCallback, useEffect, useRef } from "react";
import { UploadError, uploadMedia, type UploadState } from "@/lib/media/upload-client";
import type { MediaPurpose } from "@aresocial/shared/validations/media";

/**
 * Starts uploads keyed by a local id and cancels them on removal or unmount.
 * State changes go to `onState(localId, state)`; the caller keeps them in its
 * own draft state.
 */
export function useMediaUploads(purpose: MediaPurpose, onState: (localId: string, state: UploadState) => void) {
  const controllers = useRef(new Map<string, AbortController>());
  const onStateRef = useRef(onState);
  useEffect(() => {
    onStateRef.current = onState;
  }, [onState]);

  useEffect(() => {
    const map = controllers.current;
    return () => {
      for (const c of map.values()) c.abort();
      map.clear();
    };
  }, []);

  const start = useCallback(
    (localId: string, file: File) => {
      const controller = new AbortController();
      controllers.current.set(localId, controller);
      const report = (state: UploadState) => {
        if (!controller.signal.aborted) onStateRef.current(localId, state);
      };
      uploadMedia(file, purpose, { onState: report, signal: controller.signal })
        .then(({ mediaId, url }) => report({ status: "ready", mediaId, url }))
        .catch((error) => {
          if (controller.signal.aborted) return;
          if (process.env.NODE_ENV !== "production") console.warn(`Upload of "${file.name}" failed:`, error);
          report({ status: "failed", error: error instanceof UploadError ? error.message : "Upload failed." });
        })
        .finally(() => {
          if (controllers.current.get(localId) === controller) controllers.current.delete(localId);
        });
    },
    [purpose]
  );

  const cancel = useCallback((localId: string) => {
    controllers.current.get(localId)?.abort();
    controllers.current.delete(localId);
  }, []);

  return { start, cancel };
}
