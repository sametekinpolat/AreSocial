"use client";

import { useEffect, useState } from "react";
import type { VerificationStatusResponse } from "@aresocial/shared/api";
import { verificationPollActive, verificationPollDelay } from "@aresocial/shared/verification-status";
import { onVerifiedSignIn } from "@/lib/verification-channel";

type Status = VerificationStatusResponse["status"];

async function fetchStatus(): Promise<VerificationStatusResponse | null> {
  try {
    const response = await fetch("/verify/status", { cache: "no-store", credentials: "same-origin" });
    if (!response.ok) return null;
    return (await response.json()) as VerificationStatusResponse;
  } catch {
    return null;
  }
}

/**
 * Whether the email this browser registered has been verified (#306), for
 * the "check your email" page. Asks `/verify/status` while the tab is
 * visible, backing off (shared schedule, the same as the app), and stops at
 * a final answer or after the time limit; showing the tab again still checks
 * once. Another tab signing in from the link is heard at once.
 */
export function useVerificationStatus(enabled: boolean): VerificationStatusResponse {
  const [result, setResult] = useState<VerificationStatusResponse>({ status: "pending" });
  const done = result.status !== "pending";

  useEffect(() => {
    if (!enabled || done) return;
    const startedAt = Date.now();
    let attempt = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let alive = true;

    const settle = (next: VerificationStatusResponse | null) => {
      if (alive && next && next.status !== ("pending" satisfies Status)) setResult(next);
    };

    const schedule = () => {
      clearTimeout(timer);
      if (document.visibilityState !== "visible" || !verificationPollActive(Date.now() - startedAt)) return;
      timer = setTimeout(async () => {
        settle(await fetchStatus());
        attempt += 1;
        if (alive) schedule();
      }, verificationPollDelay(attempt));
    };

    const onVisibility = async () => {
      if (document.visibilityState !== "visible") return clearTimeout(timer);
      settle(await fetchStatus());
      if (alive) schedule();
    };

    const stopListening = onVerifiedSignIn(() => settle({ status: "signed-in" }));
    document.addEventListener("visibilitychange", onVisibility);
    schedule();
    return () => {
      alive = false;
      clearTimeout(timer);
      stopListening();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled, done]);

  return result;
}
