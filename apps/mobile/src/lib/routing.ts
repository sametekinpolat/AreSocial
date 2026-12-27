import type { AccountDeletionStatus, Onboarding } from "@aresocial/shared/api";
import type { SessionStatus } from "@/providers/session";

/**
 * Which screen groups the session may see (#173). Guests read the app with
 * sign-in a modal away; signed-in accounts finish onboarding before anything
 * else; a saved session that can't be checked or read shows the offline screen. An
 * account waiting for deletion sees only the screen that cancels it (#144). A
 * build that is too old shows only the update screen, to everyone (#432).
 */
export function screenAccess(
  status: SessionStatus,
  onboarding: Onboarding | null,
  deletion: AccountDeletionStatus | null = null,
  tooOld = false
) {
  if (tooOld) return { app: false, auth: false, onboarding: false, offline: false, deletion: false, update: true };
  const pendingDeletion = status === "signed-in" && deletion !== null;
  const needsOnboarding = status === "signed-in" && !pendingDeletion && !onboarding?.complete;
  return {
    app: status === "signed-out" || (status === "signed-in" && !needsOnboarding && !pendingDeletion),
    auth: status === "signed-out",
    onboarding: needsOnboarding,
    offline: status === "offline" || status === "storage-error",
    deletion: pendingDeletion,
    update: false,
  };
}
