"use client";

import { ErrorView, type ErrorPageProps } from "@/components/error-view";

/** For errors in the layouts below, e.g. (main)/layout.tsx: a segment's own error page doesn't cover its layout. */
export default function Error(props: ErrorPageProps) {
  return <ErrorView {...props} />;
}
