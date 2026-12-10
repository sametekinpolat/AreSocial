"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";

/** Re-reads name / email / avatar into the session token once, after an account change. */
export function SessionRefresh() {
  const { update } = useSession();
  useEffect(() => {
    void update();
    // Run once on mount; `update` changes identity on every session refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
