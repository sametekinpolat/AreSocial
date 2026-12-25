import type { VerificationStatusResponse } from "@aresocial/shared/api";
import { VerificationStatusSchema } from "@aresocial/shared/validations/mobile-auth";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { checkNetworkRateLimit, verificationStatusRateLimit } from "@/lib/rate-limit";
import { signupProofStatus } from "@/lib/services/signup-proof";

/**
 * The app's "check your email" screen asks whether the email is verified yet
 * (#306). Body: `proof`, from the register answer. A missing, wrong or
 * expired proof answers `pending`, so this reveals nothing about addresses.
 */
export const POST = withApi(
  { auth: "none", body: VerificationStatusSchema },
  async ({ body, ip }): Promise<ApiResult<VerificationStatusResponse>> => {
    const { success } = await checkNetworkRateLimit(verificationStatusRateLimit, ip);
    if (!success) return apiFail("RATE_LIMITED", "Too many checks. Please wait a moment.");
    return apiOk(await signupProofStatus(body.proof));
  }
);
