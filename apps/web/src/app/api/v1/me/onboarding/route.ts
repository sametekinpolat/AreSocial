import type { VerificationSentResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { completeOnboarding } from "@/lib/services/account";
import { signOutMobileSession } from "@/lib/services/mobile-auth";

/**
 * Sets the email and username of an account that has none yet (#170). Body:
 * email, username. Like the web, the new email must be verified: this ends
 * the session, and the app signs in again after verifying.
 */
export const POST = withApi(
  { auth: "required", allowIncompleteOnboarding: true, body: JsonObjectSchema },
  async ({ viewer, body, ip }): Promise<ApiResult<VerificationSentResponse>> => {
    const result = await completeOnboarding(viewer.userId, body, ip);
    if (!result.ok) return result;
    await signOutMobileSession(viewer.userId, viewer.sessionId);
    return apiOk(result.data);
  }
);
