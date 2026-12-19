/**
 * The public legal and help pages (#307): Terms, Privacy, FAQ and About.
 * The web serves them; the app opens the same pages in its in-app
 * browser, so there is one copy of each text. Shared so both list the
 * same pages under the same names.
 */

export type LegalSlug = "about" | "faq" | "terms" | "privacy";

export type LegalPageLink = { slug: LegalSlug; path: `/${LegalSlug}`; label: string };

/** In the order footers list them. */
export const LEGAL_PAGES: readonly LegalPageLink[] = [
  { slug: "about", path: "/about", label: "About" },
  { slug: "faq", path: "/faq", label: "FAQ" },
  { slug: "terms", path: "/terms", label: "Terms" },
  { slug: "privacy", path: "/privacy", label: "Privacy" },
];
