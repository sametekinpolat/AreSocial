"use client";

import { useEffect, useRef } from "react";
import { useSession } from "next-auth/react";

/** Re-reads name / email / avatar into the session token once, after an account change. */
export function SessionRefresh() {
  const { status, update } = useSession();
  const refreshed = useRef(false);
  useEffect(() => {
    // update() does nothing while the session is loading, as it is right after a page load.
    if (status !== "authenticated" || refreshed.current) return;
    refreshed.current = true;
    void update({});
  }, [status, update]);
  return null;
}
