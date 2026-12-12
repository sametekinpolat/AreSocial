import type { Onboarding } from "@aresocial/shared/api";
import type { SessionStatus } from "@/providers/session";

/**
 * Which screen groups the session may see (#173). Guests read the app with
 * sign-in a modal away; signed-in accounts finish onboarding before anything
 * else; a saved session that can't be checked shows the offline screen.
 */
export function screenAccess(status: SessionStatus, onboarding: Onboarding | null) {
  const needsOnboarding = status === "signed-in" && !onboarding?.complete;
  return {
    app: status === "signed-out" || (status === "signed-in" && !needsOnboarding),
    auth: status === "signed-out",
    onboarding: needsOnboarding,
    offline: status === "offline",
  };
}
