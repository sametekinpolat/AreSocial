import type { MeResponse } from "@aresocial/shared/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { hasGlobalModeratorRole } from "@/lib/moderation/global-moderator";
import { getDeletionStatus } from "@/lib/services/account-deletion";
import { getThemePreference } from "@/lib/services/settings";
import { getMe } from "@/lib/services/users";

/**
 * The signed-in account, what onboarding still needs, a pending deletion
 * (#144), the saved theme (#269) and whether to show "Mod tools" (#464). Works before onboarding is done (#161)
 * and while deletion is pending.
 */
export const GET = withApi(
  { auth: "required", allowIncompleteOnboarding: true, allowPendingDeletion: true },
  async ({ viewerId }): Promise<ApiResult<MeResponse>> => {
    const me = await getMe(viewerId);
    if (!me) return apiFail("UNAUTHORIZED", "You have been signed out. Please sign in again.");
    const [deletion, theme, isGlobalModerator] = await Promise.all([
      getDeletionStatus(viewerId),
      getThemePreference(viewerId),
      hasGlobalModeratorRole(viewerId),
    ]);
    return apiOk({ ...me, user: { ...me.user, isGlobalModerator }, deletion, preferences: { theme: theme ?? "system" } });
  }
);
