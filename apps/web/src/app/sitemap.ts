import type { MetadataRoute } from "next";
import { LEGAL_PAGES } from "@aresocial/shared/legal";
import { LEGAL_DOCS } from "@/content/legal";

/**
 * The public pages anyone can read without an account (#307). Posts and
 * communities can join once their visibility rules are settled (#315).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL || "http://localhost:3000").replace(/\/+$/, "");
  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    ...LEGAL_PAGES.map((page) => ({
      url: `${base}${page.path}`,
      lastModified: LEGAL_DOCS[page.slug].updated,
      changeFrequency: "monthly" as const,
      priority: 0.3,
    })),
  ];
}
