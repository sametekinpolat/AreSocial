"use client";

import { useEffect, useRef, useState } from "react";
import { getLinkPreviewAction, requestLinkPreviewAction } from "@/actions/media";
import { callAction } from "@/lib/call-action";
import type { LinkPreview } from "@aresocial/shared/posts";
import { LINK_PREVIEW_DEBOUNCE_MS, lookupLinkPreview, type LinkPreviewLookup } from "@aresocial/shared/composer";

export type { LinkPreviewLookup };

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
      settle(
        await lookupLinkPreview(url, {
          request: async (u) => unwrapPreview(await callAction(() => requestLinkPreviewAction(u))),
          get: async (id) => unwrapPreview(await callAction(() => getLinkPreviewAction(id))),
          wait,
          cancelled: () => cancelled,
        })
      );
    }, LINK_PREVIEW_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [url]);

  if (!url) return { status: "idle" };
  return lookup?.url === url ? lookup.result : { status: "loading" };
}

function unwrapPreview<T>(result: { ok: true; data: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new Error(result.error);
  return result.data;
}
