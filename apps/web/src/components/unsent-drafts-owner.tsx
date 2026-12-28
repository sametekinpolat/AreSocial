"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { keepDraftsOnlyOf } from "@/lib/unsent-drafts";

/** Clears unsent drafts when the account signs out, is signed out, or changes (#368). */
export function UnsentDraftsOwner() {
  const { data, status } = useSession();
  const userId = data?.user?.id ?? null;
  useEffect(() => {
    if (status !== "loading") keepDraftsOnlyOf(userId);
  }, [status, userId]);
  return null;
}
