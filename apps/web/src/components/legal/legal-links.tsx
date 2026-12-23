import Link from "next/link";
import { LEGAL_PAGES } from "@aresocial/shared/legal";
import { cn } from "@/lib/utils";

/** Links between the four pages; also under the sidebar and on sign-up (#307). */
export function LegalLinks({ current, className }: { current?: string; className?: string }) {
  return (
    <nav aria-label="About and policies" className={cn("flex flex-wrap gap-x-3 gap-y-1 text-xs text-fg-subtle", className)}>
      {LEGAL_PAGES.map((page) => (
        <Link
          key={page.slug}
          href={page.path}
          aria-current={page.slug === current ? "page" : undefined}
          className="hover:text-fg hover:underline aria-[current=page]:font-semibold aria-[current=page]:text-fg"
        >
          {page.label}
        </Link>
      ))}
    </nav>
  );
}
