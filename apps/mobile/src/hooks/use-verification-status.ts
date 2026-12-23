import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { verificationPollActive, verificationPollDelay } from "@aresocial/shared/verification-status";
import { api } from "@/lib/api";

/** In the background or switching away. Some platforms start as "unknown": that counts as visible. */
const away = (state: string | null | undefined) => state === "background" || state === "inactive";

/**
 * The email this device registered, once it's verified (#306); `null` until
 * then. Asks the server while the app is in the foreground, backing off on
 * the schedule the web uses, and stops at the answer or after the time limit.
 * Coming back to the app (from the mail app or the browser) always checks
 * once. No proof: nothing to ask.
 */
export function useVerifiedEmail(proof: string | null): string | null {
  const [verified, setVerified] = useState<string | null>(null);

  useEffect(() => {
    if (!proof || verified) return;
    const startedAt = Date.now();
    let attempt = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let alive = true;

    const check = async () => {
      try {
        const result = await api.auth.verificationStatus(proof);
        if (alive && result.status === "verified") setVerified(result.email);
      } catch {
        // Offline or rate-limited: the next check tries again.
      }
    };

    const schedule = () => {
      clearTimeout(timer);
      if (away(AppState.currentState) || !verificationPollActive(Date.now() - startedAt)) return;
      timer = setTimeout(async () => {
        await check();
        attempt += 1;
        if (alive) schedule();
      }, verificationPollDelay(attempt));
    };

    const subscription = AppState.addEventListener("change", (state) => {
      if (away(state)) return clearTimeout(timer);
      void check().then(() => alive && schedule());
    });
    schedule();
    return () => {
      alive = false;
      clearTimeout(timer);
      subscription.remove();
    };
  }, [proof, verified]);

  return verified;
}
