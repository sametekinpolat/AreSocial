import type { MeResponse } from "@aresocial/shared/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getMe } from "@/lib/services/users";

/** The signed-in account and what onboarding still needs. Works before onboarding is done (#161). */
export const GET = withApi(
  { auth: "required", allowIncompleteOnboarding: true },
  async ({ viewerId }): Promise<ApiResult<MeResponse>> => {
    const me = await getMe(viewerId);
    return me ? apiOk(me) : apiFail("UNAUTHORIZED", "You have been signed out. Please sign in again.");
  }
);
