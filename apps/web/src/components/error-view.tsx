"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { outdatedTabPage, reloadPage } from "@/lib/outdated-tab";
import { hasUnavailableDigest } from "@/lib/unavailable";
import { UNAVAILABLE_MESSAGE } from "@aresocial/shared/request-errors";

export type ErrorPageProps = { error: Error & { digest?: string }; retry: () => void };

/**
 * The body of the route error boundaries (#143). Logs the error, offers a
 * retry (`retry` asks the server again; `reset` would only redraw the same
 * failure) and a way home. In a tab from before a deploy only a reload
 * helps, so that replaces the retry (#460). The digest lets a
 * report be matched with the server log without showing the error itself.
 */
export function ErrorView({ error, retry }: ErrorPageProps) {
  const unavailable = hasUnavailableDigest(error);
  const outdated = outdatedTabPage(error);
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto w-full max-w-[560px] px-3 py-10 md:px-6 md:py-16">
      <EmptyState
        icon={<TriangleAlert />}
        title={outdated?.title ?? "Something went wrong"}
        description={
          outdated?.description ??
          (unavailable
            ? UNAVAILABLE_MESSAGE
            : "We couldn't load this page. Try again, and if it keeps happening, come back in a little while.")
        }
        action={
          <div className="flex flex-col items-center gap-3">
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="md" onClick={outdated ? reloadPage : retry}>
                <RotateCw /> {outdated ? "Reload" : "Try again"}
              </Button>
              <Button asChild variant="outline" size="md">
                <Link href="/">Go home</Link>
              </Button>
            </div>
            {error.digest && !unavailable && <p className="font-mono text-xs text-fg-subtle">Error code: {error.digest}</p>}
          </div>
        }
      />
    </div>
  );
}
