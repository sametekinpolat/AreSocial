import type { Metadata } from "next";
import { notFound } from "next/navigation";

// A not-found.tsx can't set the title, so the route that leads to it does.
export const metadata: Metadata = { title: "Page not found" };

/**
 * Catches every URL no other route matches, so an unknown address shows the
 * styled 404 inside the app shell ((main)/not-found.tsx) instead of the bare
 * root one (#143). More specific routes always win over a catch-all.
 */
export default function MissingPage() {
  notFound();
}
