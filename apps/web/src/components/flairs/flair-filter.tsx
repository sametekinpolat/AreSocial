"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { FlairOption } from "@aresocial/shared/validations/flair";
import { flairChipStyle } from "@/components/flairs/flair-picker";
import { toggleChipClass } from "@/components/ui/toggle-chip";

/**
 * A community feed's flair filter (#320): one chip per flair, kept in the
 * URL as `?flair=` next to `?sort=`. Nothing when the community has none.
 */
export function FlairFilter({ flairs, current, sort }: { flairs: FlairOption[]; current: string | null; sort: string }) {
  const pathname = usePathname();
  if (flairs.length === 0) return null;
  const href = (flair: string | null) => {
    const params = new URLSearchParams();
    if (sort !== "new") params.set("sort", sort);
    if (flair) params.set("flair", flair);
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  };
  return (
    <nav aria-label="Filter by flair" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      <Link href={href(null)} scroll={false} aria-current={current === null ? "true" : undefined} className={toggleChipClass(current === null, "neutral")}>
        All
      </Link>
      {flairs.map((flair) => {
        const on = current === flair.id;
        return (
          <Link
            key={flair.id}
            href={href(on ? null : flair.id)}
            scroll={false}
            aria-current={on ? "true" : undefined}
            className={toggleChipClass(on)}
            style={flairChipStyle(flair.colorHex, on)}
          >
            {flair.name}
          </Link>
        );
      })}
    </nav>
  );
}
