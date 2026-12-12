"use client";

import { useState } from "react";
import { toast } from "@/components/ui/toast";

/**
 * Native share sheet when available, otherwise copy the link.
 * `copied` flips true for a moment after a copy.
 */
export function useShare() {
  const [copied, setCopied] = useState(false);

  async function share({ title, path }: { title: string; path: string }) {
    const url = new URL(path, window.location.origin).toString();
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Link copied");
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // user cancelled the share sheet — nothing to do
    }
  }

  return { share, copied };
}
