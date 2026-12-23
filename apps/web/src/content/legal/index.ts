import type { LegalSlug } from "@aresocial/shared/legal";
import { about } from "./about";
import { faq } from "./faq";
import { privacy } from "./privacy";
import { terms } from "./terms";
import type { FaqDoc, LegalDoc } from "./types";

export type { FaqDoc, FaqEntry, LegalDoc } from "./types";

/** Every legal and help page (#307), by slug. */
export const LEGAL_DOCS: Record<LegalSlug, LegalDoc | FaqDoc> = { about, faq, terms, privacy };

/** The versions a user agrees to at sign-up (#308) and on a change (#309). */
export const POLICY_VERSIONS = { terms: terms.version, privacy: privacy.version } as const;
