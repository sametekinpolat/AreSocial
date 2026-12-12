"use client";

import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** Links to our own pages stay in the tab; everything else opens a new one. */
const isInternal = (href?: string) => !!href && href.startsWith("/") && !href.startsWith("//");

/*
 * Sizes are relative (em) so the same renderer fits post bodies, comments and
 * previews — the parent sets the base size. Colours come from theme tokens,
 * and accents follow the surrounding community tint.
 */
const components: Components = {
  h1: ({ children }) => (
    <h2 className="mb-2 mt-5 font-display text-[1.3em] font-bold leading-tight first:mt-0">{children}</h2>
  ),
  h2: ({ children }) => (
    <h3 className="mb-2 mt-4 font-display text-[1.18em] font-bold leading-tight first:mt-0">{children}</h3>
  ),
  h3: ({ children }) => <h4 className="mb-1.5 mt-3 text-[1.05em] font-bold first:mt-0">{children}</h4>,
  h4: ({ children }) => <h5 className="mb-1 mt-3 font-bold first:mt-0">{children}</h5>,
  p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
  strong: ({ children }) => <strong className="font-bold">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  del: ({ children }) => <del className="text-fg-subtle line-through">{children}</del>,
  pre: ({ children }) => (
    <pre className="my-3 overflow-x-auto rounded-control border border-line bg-surface-2 p-3.5 font-mono text-[0.85em] leading-relaxed [&>code]:bg-transparent [&>code]:p-0 [&>code]:text-[1em]">
      {children}
    </pre>
  ),
  code: ({ className, children, ...props }) => (
    <code
      className={cn(
        "font-mono text-[0.88em]",
        !/language-/.test(className ?? "") && "rounded-[0.4rem] bg-surface-2 px-1.5 py-0.5 text-fg"
      )}
      {...props}
    >
      {children}
    </code>
  ),
  ul: ({ children, className }) => (
    <ul
      className={cn(
        "mb-3 space-y-1 pl-5 marker:text-fg-subtle last:mb-0",
        className?.includes("contains-task-list") ? "list-none pl-0" : "list-disc"
      )}
    >
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-3 list-decimal space-y-1 pl-5 marker:font-semibold marker:text-fg-subtle last:mb-0">
      {children}
    </ol>
  ),
  li: ({ children, className }) => (
    <li className={cn("pl-1", className?.includes("task-list-item") && "flex items-start gap-2 pl-0")}>{children}</li>
  ),
  input: ({ checked, type }) =>
    type === "checkbox" ? (
      <span
        role="img"
        aria-label={checked ? "Done" : "Not done"}
        className={cn(
          "mt-[0.25em] flex size-[1.05em] shrink-0 items-center justify-center rounded-[0.3rem] border-2",
          checked ? "border-tint bg-tint text-tint-fg" : "border-line-strong"
        )}
      >
        {checked && <Check className="size-[0.75em]" strokeWidth={3.5} />}
      </span>
    ) : null,
  blockquote: ({ children }) => (
    <blockquote className="my-3 rounded-r-control border-l-[3px] border-tint-line bg-tint-softer py-2 pl-3.5 pr-3 text-fg-muted [&>p]:mb-1">
      {children}
    </blockquote>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      className="font-medium text-tint-text underline decoration-tint-line decoration-2 underline-offset-2 transition-colors hover:decoration-current"
      {...(isInternal(href) ? {} : { target: "_blank", rel: "noopener noreferrer nofollow" })}
    >
      {children}
    </a>
  ),
  img: ({ src, alt }) => {
    if (typeof src !== "string") return null;
    // User content from arbitrary hosts, so next/image's optimiser can't be used.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt ?? ""} loading="lazy" className="my-3 max-h-[28rem] rounded-card border border-line" />;
  },
  hr: () => <hr className="my-5 border-line" />,
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto rounded-control border border-line">
      <table className="w-full border-collapse text-[0.9em]">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border-b border-line bg-surface-2 px-3 py-2 text-left font-semibold">{children}</th>
  ),
  td: ({ children }) => <td className="border-t border-line px-3 py-2 first:border-t-0">{children}</td>,
};

// Preview mode: everything renders inline so line-clamp works.
const inline = ({ children }: { children?: React.ReactNode }) => <span>{children} </span>;
const previewComponents: Components = {
  h1: ({ children }) => <span className="font-bold">{children} </span>,
  h2: ({ children }) => <span className="font-bold">{children} </span>,
  h3: ({ children }) => <span className="font-semibold">{children} </span>,
  h4: ({ children }) => <span className="font-semibold">{children} </span>,
  p: inline,
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  del: ({ children }) => <del className="line-through">{children}</del>,
  pre: ({ children }) => <span className="font-mono">{children}</span>,
  code: ({ children }) => <code className="rounded bg-surface-2 px-1 font-mono text-[0.9em]">{children}</code>,
  ul: inline,
  ol: inline,
  li: inline,
  input: () => null,
  blockquote: ({ children }) => <span className="italic">{children}</span>,
  a: ({ children }) => <span className="text-tint-text">{children}</span>,
  img: ({ alt }) => (alt ? <span>[{alt}] </span> : null),
  hr: () => <span> — </span>,
  table: inline,
  th: inline,
  td: inline,
};

export function MarkdownContent({
  content,
  className,
  preview = false,
}: {
  content: string;
  className?: string;
  /** Inline, clampable rendering for feed cards. */
  preview?: boolean;
}) {
  if (preview) {
    return (
      <p className={cn("break-words leading-relaxed", className)}>
        <Markdown remarkPlugins={[remarkGfm]} components={previewComponents}>
          {content}
        </Markdown>
      </p>
    );
  }

  return (
    <div className={cn("break-words leading-relaxed", className)}>
      <Markdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </Markdown>
    </div>
  );
}
