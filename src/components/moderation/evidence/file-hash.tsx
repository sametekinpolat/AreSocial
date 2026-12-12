"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

/** A SHA-256 hash, shortened, with the whole of it on hover and a copy button. */
export function FileHash({ sha256 }: { sha256: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <span className="inline-flex items-center gap-1">
      <code title={sha256} className="font-mono text-xs">
        {sha256.slice(0, 16)}…
      </code>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        className="size-6 px-0"
        aria-label={copied ? "Hash copied" : "Copy the full file hash"}
        onClick={() =>
          navigator.clipboard.writeText(sha256).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          })
        }
      >
        {copied ? <Check /> : <Copy />}
      </Button>
    </span>
  );
}
