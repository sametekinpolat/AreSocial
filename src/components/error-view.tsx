"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

/**
 * The body of the route error boundaries (#143). Logs the error, offers a
 * retry (`reset` re-renders the segment) and a way home. The digest lets a
 * report be matched with the server log without showing the error itself.
 */
export function ErrorView({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto w-full max-w-[560px] px-3 py-10 md:px-6 md:py-16">
      <EmptyState
        icon={<TriangleAlert />}
        title="Something went wrong"
        description="We couldn't load this page. Try again, and if it keeps happening, come back in a little while."
        action={
          <div className="flex flex-col items-center gap-3">
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="md" onClick={reset}>
                <RotateCw /> Try again
              </Button>
              <Button asChild variant="outline" size="md">
                <Link href="/">Go home</Link>
              </Button>
            </div>
            {error.digest && <p className="font-mono text-xs text-fg-subtle">Error code: {error.digest}</p>}
          </div>
        }
      />
    </div>
  );
}
