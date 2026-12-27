"use client";

import { useEffect } from "react";
import { outdatedTabPage, reloadPage } from "@/lib/outdated-tab";
import "./globals.css";

/**
 * Last resort when the root layout itself fails (#143). It replaces the
 * whole document, so it keeps to plain markup: no providers, no app shell.
 */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const outdated = outdatedTabPage(error);
  const title = outdated?.title ?? "Something went wrong";
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-dvh items-center justify-center p-6">
        <main className="max-w-sm space-y-3 text-center">
          <title>{`${title} · AreSocial`}</title>
          <h1 className="font-display text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-fg-muted">{outdated?.description ?? "AreSocial couldn't load. Try again in a moment."}</p>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={outdated ? reloadPage : retry}
              className="rounded-full bg-tint px-5 py-2.5 font-semibold text-tint-fg"
            >
              {outdated ? "Reload" : "Try again"}
            </button>
            {/* A full page load, since the app around this page is broken. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className="rounded-full border border-line-strong px-5 py-2.5 font-semibold">
              Go home
            </a>
          </div>
          {error.digest && <p className="font-mono text-xs text-fg-subtle">Error code: {error.digest}</p>}
        </main>
      </body>
    </html>
  );
}
