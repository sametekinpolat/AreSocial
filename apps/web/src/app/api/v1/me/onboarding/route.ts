import { fail } from "@/lib/services/result";
import type { ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import type { VerificationSentResponse } from "@aresocial/shared/api";

/**
 * Was: set the email and username of an account created by an OAuth
 * sign-up (#170). Providers no longer create accounts (#274), so every
 * account is complete and this only answers that. Kept for one release so
 * installed app builds get a clear answer; then it is deleted.
 */
export const POST = withApi(
  { auth: "required", allowIncompleteOnboarding: true },
  async (): Promise<ApiResult<VerificationSentResponse>> =>
    fail("CONFLICT", "Your account is already set up. Update the app to continue.")
);
