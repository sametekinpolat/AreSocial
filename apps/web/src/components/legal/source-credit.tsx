import { SOURCE_CREDIT } from "@aresocial/shared/legal";
import { cn } from "@/lib/utils";

/** The copyright and licence notice, with links to the source and the licence. */
export function SourceCredit({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-wrap gap-x-3 gap-y-1 text-xs text-fg-subtle", className)}>
      <p className="w-full">{SOURCE_CREDIT.notice}</p>
      {SOURCE_CREDIT.links.map((link) => (
        <a key={link.url} href={link.url} target="_blank" rel="noopener" className="underline hover:text-fg">
          {link.label}
        </a>
      ))}
    </div>
  );
}
