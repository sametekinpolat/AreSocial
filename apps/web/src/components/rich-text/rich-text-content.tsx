"use client";

import { Fragment, useMemo } from "react";
import { ArrowUpRight } from "lucide-react";
import { Spoiler } from "@/components/rich-text/spoiler";
import { cn } from "@/lib/utils";
import { inlineRuns, type InlinePart } from "@aresocial/shared/rich-text/inline-runs";
import { readableDoc } from "@aresocial/shared/rich-text/unknown";
import type {
  RichTextBlock,
  RichTextDoc,
  RichTextInline,
  RichTextMark,
} from "@aresocial/shared/rich-text/schema";

/**
 * Renders a stored rich text document (see lib/rich-text/schema.ts).
 *
 * Plain React elements, no editor code, so feeds stay light. Sizes are
 * relative (em) so the parent sets the base size, colours come from theme
 * tokens, and accents follow the surrounding community tint.
 *
 * `preview` renders everything inline inside one paragraph so `line-clamp`
 * works on feed cards.
 */
export function RichTextContent({
  doc: stored,
  className,
  preview = false,
}: {
  doc: RichTextDoc;
  className?: string;
  preview?: boolean;
}) {
  // A tab left open through a deploy can get blocks it doesn't know (#444).
  const doc = useMemo(() => readableDoc(stored, "Reload the page to see this part"), [stored]);
  if (preview) {
    return (
      <p data-slot="rich-text" className={cn("break-words leading-relaxed", className)}>
        {doc.content.map((b, i) => (
          <Fragment key={i}>
            <PreviewBlock block={b} />{" "}
          </Fragment>
        ))}
      </p>
    );
  }
  return (
    <div data-slot="rich-text" className={cn("rich-text", className)}>
      {doc.content.map((b, i) => (
        <Block key={i} block={b} />
      ))}
    </div>
  );
}

/* ── Inline ─────────────────────────────────────────────────────────────── */

function applyMark(mark: RichTextMark, children: React.ReactNode, preview: boolean): React.ReactNode {
  switch (mark.type) {
    case "bold":
      return <strong className="font-bold">{children}</strong>;
    case "italic":
      return <em className="italic">{children}</em>;
    case "strike":
      return <s className="text-fg-subtle">{children}</s>;
    case "superscript":
      return <sup className="text-[0.72em]">{children}</sup>;
    case "code":
      return <code className="rounded-[0.4rem] bg-surface-2 px-1 font-mono text-[0.88em]">{children}</code>;
    case "spoiler":
      return <Spoiler>{children}</Spoiler>;
    case "link":
      // Inside a card link a nested <a> is invalid, so previews show the text only.
      if (preview) return <span className="font-medium text-tint-text">{children}</span>;
      return <InlineLink href={mark.attrs.href}>{children}</InlineLink>;
  }
}

/** Link with custom text plus a small arrow, so readers know it leaves the page. */
export function InlineLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow ugc" title={href}>
      {children}
      <ArrowUpRight aria-hidden className="ml-px inline size-[0.85em] -translate-y-px align-middle opacity-70" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

// Marks wrap from the inside out, so a link always ends up outermost and the
// arrow sits after all the styled text. Neighbouring spoiler text is one
// spoiler (see inlineRuns).
function Inline({ nodes, preview = false }: { nodes?: RichTextInline[]; preview?: boolean }) {
  return inlineRuns(nodes).map((run, i) => {
    if (run.type !== "spoiler") return <Fragment key={i}>{part(run, preview)}</Fragment>;
    const spoiler = (
      <Spoiler inLink={!!run.link && !preview}>
        {run.parts.map((p, j) => (
          <Fragment key={j}>{part(p, preview)}</Fragment>
        ))}
      </Spoiler>
    );
    return <Fragment key={i}>{run.link ? applyMark(run.link, spoiler, preview) : spoiler}</Fragment>;
  });
}

function part(p: InlinePart, preview: boolean): React.ReactNode {
  if (p.type === "hardBreak") return preview ? " " : <br />;
  return p.marks.reduce<React.ReactNode>((acc, m) => applyMark(m, acc, preview), p.text);
}

/* ── Blocks ─────────────────────────────────────────────────────────────── */
// Styling lives in the shared `.rich-text` stylesheet (globals.css), which
// the editor uses too.

function Blocks({ blocks }: { blocks: RichTextBlock[] }) {
  return blocks.map((b, i) => <Block key={i} block={b} />);
}

function Block({ block }: { block: RichTextBlock }) {
  switch (block.type) {
    case "paragraph":
      return (
        <p>
          <Inline nodes={block.content} />
        </p>
      );
    case "heading":
      return (
        <h2>
          <Inline nodes={block.content} />
        </h2>
      );
    case "codeBlock":
      return (
        <pre data-language={block.attrs?.language ?? undefined}>
          <code>{(block.content ?? []).map((t) => t.text).join("")}</code>
        </pre>
      );
    case "bulletList":
    case "orderedList": {
      const items = block.content.map((item, i) => (
        <li key={i}>
          <Blocks blocks={item.content} />
        </li>
      ));
      return block.type === "orderedList" ? <ol start={block.attrs?.start}>{items}</ol> : <ul>{items}</ul>;
    }
    case "blockquote":
      return (
        <blockquote>
          <Blocks blocks={block.content} />
        </blockquote>
      );
    case "table":
      return (
        <div className="tableWrapper">
          <table>
            <tbody>
              {block.content.map((row, r) => (
                <tr key={r}>
                  {row.content.map((cell, c) => {
                    const Cell = cell.type === "tableHeader" ? "th" : "td";
                    return (
                      <Cell key={c} scope={cell.type === "tableHeader" ? (r === 0 ? "col" : "row") : undefined}>
                        <Blocks blocks={cell.content} />
                      </Cell>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

/* ── Preview (inline, clampable) ────────────────────────────────────────── */

function PreviewBlock({ block }: { block: RichTextBlock }): React.ReactNode {
  switch (block.type) {
    case "paragraph":
      return <Inline nodes={block.content} preview />;
    case "heading":
      return (
        <span className="font-semibold text-fg">
          <Inline nodes={block.content} preview />
        </span>
      );
    case "codeBlock":
      return (
        <code className="rounded bg-surface-2 px-1 font-mono text-[0.9em]">
          {(block.content ?? []).map((t) => t.text).join(" ")}
        </code>
      );
    case "blockquote":
      return (
        <span className="italic">
          {block.content.map((b, i) => (
            <Fragment key={i}>
              <PreviewBlock block={b} />{" "}
            </Fragment>
          ))}
        </span>
      );
    case "bulletList":
    case "orderedList":
      return block.content.map((item, i) => (
        <Fragment key={i}>
          {block.type === "orderedList" ? `${(block.attrs?.start ?? 1) + i}. ` : "• "}
          {item.content.map((b, j) => (
            <Fragment key={j}>
              <PreviewBlock block={b} />{" "}
            </Fragment>
          ))}
        </Fragment>
      ));
    case "table":
      return block.content.map((row, r) => (
        <Fragment key={r}>
          {row.content.map((cell, c) => (
            <Fragment key={c}>
              {c > 0 && <span className="text-fg-subtle"> · </span>}
              {cell.content.map((b, j) => (
                <PreviewBlock key={j} block={b} />
              ))}
            </Fragment>
          ))}{" "}
        </Fragment>
      ));
  }
}
