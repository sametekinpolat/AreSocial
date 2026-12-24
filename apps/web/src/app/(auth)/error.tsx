"use client";

import { ErrorView, type ErrorPageProps } from "@/components/error-view";

export default function Error(props: ErrorPageProps) {
  return <ErrorView {...props} />;
}
