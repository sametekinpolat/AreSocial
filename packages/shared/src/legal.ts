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

/** A sign-up checkbox's text: `before`, then a link to the page named `link`. */
export type AgreementCopy = { before: string; link: string; slug: LegalSlug; missing: string };

/**
 * The two required choices on the sign-up form (#308), worded the same on
 * the web and in the app. Under KVKK the Privacy Policy is a notice users
 * read, not something they consent to, so it has its own wording. The legal
 * review (#114, #132) should confirm all three.
 */
export const SIGN_UP_AGREEMENTS = {
  acceptTerms: {
    before: "I agree to the ",
    link: "Terms of Service",
    slug: "terms",
    missing: "You need to agree to the Terms of Service to create an account.",
  },
  acknowledgePrivacy: {
    before: "I have read the ",
    link: "Privacy Policy",
    slug: "privacy",
    missing: "Please confirm you've read the Privacy Policy, which explains how your data is used.",
  },
} as const satisfies Record<string, AgreementCopy>;

/** The optional, unticked third choice (#308): platform news, never marketing. */
export const PLATFORM_UPDATE_EMAILS_COPY = {
  label: "Email me about AreSocial updates",
  hint: "Occasional emails about new features and platform changes. Never marketing.",
} as const;

/**
 * The copyright and licence notice with a link to the source, shown on the
 * web's legal pages and in the account drawer on the web and in the app.
 * NOTICE requires modified versions to keep the name, author and link.
 */
export const SOURCE_CREDIT = {
  notice: "AreSocial © 2026 Samet Ekin Polat and contributors. Free software, with no warranty.",
  links: [
    { label: "Source code", url: "https://github.com/sametekinpolat/AreSocial" },
    { label: "AGPL-3.0 licence", url: "https://www.gnu.org/licenses/agpl-3.0.html" },
  ],
} as const;
