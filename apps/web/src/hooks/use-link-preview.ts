"use client";

import { useEffect, useRef, useState } from "react";
import { getLinkPreviewAction, requestLinkPreviewAction } from "@/actions/media";
import type { LinkPreview } from "@aresocial/shared/posts";

export type LinkPreviewLookup =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; preview: LinkPreview }
  /** No preview for this link (failed, blocked, nothing to show, or signed out). */
  | { status: "none" };

const DEBOUNCE_MS = 600;
/** Poll delays while the worker fetches; about 25 seconds in all. */
const POLL_DELAYS = [700, 1000, 1000, 1500, 1500, 2000, 2000, 3000, 3000, 3000, 3000, 3000];

/**
 * Asks the server for a link's preview once typing pauses, then polls until
 * the media worker has fetched it (#104). `url` must already be normalized;
 * `null` means there is nothing to look up. `onResult` gets the preview, or
 * `null` when there is none, for the composer's draft.
 */
export function useLinkPreview(url: string | null, onResult?: (preview: LinkPreview | null) => void): LinkPreviewLookup {
  const [lookup, setLookup] = useState<{ url: string; result: LinkPreviewLookup } | null>(null);
  const onResultRef = useRef(onResult);
  useEffect(() => {
    onResultRef.current = onResult;
  });

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const settle = (result: LinkPreviewLookup) => {
      if (cancelled) return;
      setLookup({ url, result });
      if (result.status === "ready") onResultRef.current?.(result.preview);
      if (result.status === "none") onResultRef.current?.(null);
    };
    const wait = (ms: number) => new Promise<void>((resolve) => (timer = setTimeout(resolve, ms)));

    timer = setTimeout(async () => {
      settle({ status: "loading" });
      try {
        let res = await requestLinkPreviewAction(url);
        for (let i = 0; !cancelled && res.ok && res.data.status === "pending" && i < POLL_DELAYS.length; i++) {
          await wait(POLL_DELAYS[i]);
          if (cancelled) return;
          res = await getLinkPreviewAction(res.data.id);
        }
        if (!res.ok || res.data.status !== "ready" || !res.data.preview) return settle({ status: "none" });
        settle({ status: "ready", preview: res.data.preview });
      } catch {
        settle({ status: "none" });
      }
    }, DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [url]);

  if (!url) return { status: "idle" };
  return lookup?.url === url ? lookup.result : { status: "loading" };
}
