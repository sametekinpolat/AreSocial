import type { OnboardingResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { setInitialPassword } from "@/lib/services/account";
import { currentOnboarding } from "@/lib/services/users";

/** Sets the first real password on an account that must set one (#170). Body: password, confirm. */
export const POST = withApi(
  { auth: "required", allowIncompleteOnboarding: true, body: JsonObjectSchema },
  async ({ viewerId, body }): Promise<ApiResult<OnboardingResponse>> => {
    const result = await setInitialPassword(viewerId, { password: body.password, confirm: body.confirm });
    if (!result.ok) return result;
    const onboarding = await currentOnboarding(viewerId);
    return onboarding ? apiOk({ onboarding }) : apiFail("UNAUTHORIZED", "You have been signed out. Please sign in again.");
  }
);
