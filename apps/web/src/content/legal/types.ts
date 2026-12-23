import type { LegalSlug } from "@aresocial/shared/legal";

/**
 * One legal or help page (#307). The text lives here, not in a component.
 * `version` identifies the text a user agreed to: sign-up (#308) records
 * it, and a new version asks users to accept again (#309). Change it
 * whenever the meaning of Terms or Privacy changes.
 */
type LegalDocBase = {
  slug: LegalSlug;
  title: string;
  /** Meta description, and the line under the title. */
  description: string;
  version: string;
  /** ISO date shown as "Last updated". */
  updated: string;
  /** Placeholder text, shown with a notice until the real text is written (#114). */
  draft: boolean;
};

export type LegalDoc = LegalDocBase & { kind: "markdown"; body: string };

export type FaqEntry = { question: string; answer: string };

export type FaqDoc = LegalDocBase & { kind: "faq"; entries: FaqEntry[] };
