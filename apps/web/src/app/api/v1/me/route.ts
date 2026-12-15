import type { MeResponse } from "@aresocial/shared/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getDeletionStatus } from "@/lib/services/account-deletion";
import { getMe } from "@/lib/services/users";

/**
 * The signed-in account, what onboarding still needs, and a pending deletion
 * (#144). Works before onboarding is done (#161) and while deletion is pending.
 */
export const GET = withApi(
  { auth: "required", allowIncompleteOnboarding: true, allowPendingDeletion: true },
  async ({ viewerId }): Promise<ApiResult<MeResponse>> => {
    const me = await getMe(viewerId);
    return me ? apiOk({ ...me, deletion: await getDeletionStatus(viewerId) }) : apiFail("UNAUTHORIZED", "You have been signed out. Please sign in again.");
  }
);
