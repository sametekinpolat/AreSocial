import type { VerifyEmailResponse } from "@aresocial/shared/api";
import { VerifyEmailLinkSchema } from "@aresocial/shared/validations/mobile-auth";
import type { ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { mobileVerifyEmail } from "@/lib/services/mobile-auth";

/**
 * Opens the sign-up verification link in the app (#272). Body: `token`, and
 * on the device that registered, `proof`, `deviceName` and `platform`: then
 * the link signs in too (#306, see mobileVerifyEmail). Otherwise it verifies
 * only, like the web's page in a browser without the sign-up proof.
 */
export const POST = withApi(
  { auth: "none", body: VerifyEmailLinkSchema },
  async ({ body, ip }): Promise<ApiResult<VerifyEmailResponse>> => mobileVerifyEmail(body, ip)
);
