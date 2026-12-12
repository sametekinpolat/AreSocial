import * as React from "react";
import { Lock } from "lucide-react";

/** Label / value row for details people can see but not edit. */
export function ReadOnlyRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
      <dt className="flex items-center gap-1.5 text-sm text-fg-muted">
        <Lock className="size-3.5 text-fg-subtle" aria-hidden />
        {label}
      </dt>
      <dd className="min-w-0 truncate text-right text-sm font-semibold">{children}</dd>
    </div>
  );
}
