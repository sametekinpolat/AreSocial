import type { OnboardingResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { chooseUsername } from "@/lib/services/account";
import { currentOnboarding } from "@/lib/services/users";

/** Replaces a username that broke the rules (#140), for accounts asked to choose a new one (#170). Body: username. */
export const POST = withApi(
  { auth: "required", allowIncompleteOnboarding: true, body: JsonObjectSchema },
  async ({ viewerId, body }): Promise<ApiResult<OnboardingResponse & { username: string }>> => {
    const result = await chooseUsername(viewerId, { username: body.username });
    if (!result.ok) return result;
    const onboarding = await currentOnboarding(viewerId);
    return onboarding
      ? apiOk({ onboarding, username: result.data.username })
      : apiFail("UNAUTHORIZED", "You have been signed out. Please sign in again.");
  }
);
