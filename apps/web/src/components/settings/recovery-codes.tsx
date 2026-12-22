"use client";

import { useState } from "react";
import { Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { InlineAlert } from "@/components/ui/inline-alert";
import { toast } from "@/components/ui/toast";

/** New recovery codes, shown once (#349): Copy, Download, and "I've saved them" before going on. */
export function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [saved, setSaved] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      toast.success("Recovery codes copied");
    } catch {
      toast.error("Couldn't copy. Select the codes and copy them yourself.");
    }
  }

  function download() {
    const text = `AreSocial recovery codes\n\nEach code works once, instead of a code from your app or email.\nKeep them somewhere safe and private.\n\n${codes.join("\n")}\n`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "aresocial-recovery-codes.txt";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <InlineAlert tone="info">
        These are shown only now. Each one works once if you lose your other ways to get a code.
      </InlineAlert>
      <ul aria-label="Recovery codes" className="grid grid-cols-2 gap-2 rounded-control bg-surface-2 p-3 text-center font-mono text-sm">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={copy}>
          <Copy /> Copy
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={download}>
          <Download /> Download
        </Button>
      </div>
      <Checkbox id="recovery-codes-saved" label="I've saved them" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
      <Button type="button" className="w-full" disabled={!saved} onClick={onDone}>
        Done
      </Button>
    </div>
  );
}
