import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { MarkdownContent } from "@/components/markdown-content";
import { Chip } from "@/components/ui/chip";
import { InlineAlert } from "@/components/ui/inline-alert";
import { ModeToggle } from "@/components/ui/mode-toggle";
import type { FaqDoc, LegalDoc } from "@/content/legal";
import { LegalLinks } from "@/components/legal/legal-links";
import { SourceCredit } from "@/components/legal/source-credit";

const UPDATED = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/**
 * Terms, Privacy, FAQ and About (#307). A plain reading layout instead of
 * the app shell: the app opens these pages in its in-app browser, where
 * the web's tabs and sidebar would only get in the way.
 */
export function LegalPage({ doc }: { doc: LegalDoc | FaqDoc }) {
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="mx-auto flex max-w-2xl items-center justify-between px-5 pt-4 sm:px-8">
        <Link href="/" className="rounded-chip" aria-label="AreSocial home">
          <Logo />
        </Link>
        <ModeToggle />
      </header>

      <main className="mx-auto max-w-2xl px-5 pb-[calc(2.5rem+var(--safe-bottom))] pt-8 sm:px-8">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-3xl font-bold leading-tight">{doc.title}</h1>
          {doc.draft && <Chip tone="warning">Draft</Chip>}
        </div>
        <p className="mt-2 text-fg-muted">{doc.description}</p>
        <p className="mt-1 text-sm text-fg-subtle">
          Last updated <time dateTime={doc.updated}>{UPDATED.format(new Date(doc.updated))}</time>
        </p>

        {doc.draft && (
          <InlineAlert tone="info" className="mt-5">
            This is placeholder text. The final version is being written.
          </InlineAlert>
        )}

        <div className="mt-8">
          {doc.kind === "faq" ? <FaqList doc={doc} /> : <MarkdownContent content={doc.body} className="text-[15px]" />}
        </div>
      </main>

      <LegalFooter current={doc.slug} />
    </div>
  );
}

/** Question and answer pairs, each answer folded until opened. */
function FaqList({ doc }: { doc: FaqDoc }) {
  return (
    <div className="divide-y divide-line rounded-card border border-line bg-surface">
      {doc.entries.map((entry) => (
        <details key={entry.question} className="group px-4 py-3">
          <summary className="cursor-pointer list-none font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
            <span className="flex items-center justify-between gap-3">
              {entry.question}
              <span aria-hidden className="text-fg-subtle transition-transform group-open:rotate-45">
                +
              </span>
            </span>
          </summary>
          <MarkdownContent content={entry.answer} className="mt-2 text-[15px] text-fg-muted" />
        </details>
      ))}
    </div>
  );
}

function LegalFooter({ current }: { current: string }) {
  return (
    <footer className="mx-auto max-w-2xl border-t border-line px-5 py-6 sm:px-8">
      <LegalLinks current={current} />
      <SourceCredit className="mt-3" />
    </footer>
  );
}
