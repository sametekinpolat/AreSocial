import type { VerifyEmailResponse } from "@aresocial/shared/api";
import { VerifyEmailLinkSchema } from "@aresocial/shared/validations/mobile-auth";
import type { ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { mobileVerifyEmail } from "@/lib/services/mobile-auth";

/**
 * Verifies the sign-up link in the app (#272). Body: `token`, and on the
 * device that registered, `proof`, `deviceName` and `platform`: then the link
 * signs in too (#306). Anywhere else, the account's `password` (#397): then
 * it verifies, and the app logs in next. The token alone is refused.
 */
export const POST = withApi(
  { auth: "none", body: VerifyEmailLinkSchema },
  async ({ body, ip, appBuild }): Promise<ApiResult<VerifyEmailResponse>> => mobileVerifyEmail(body, ip, appBuild)
);
