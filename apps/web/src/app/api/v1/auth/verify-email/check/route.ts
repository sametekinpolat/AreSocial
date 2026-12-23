import type { SignUpLinkResponse } from "@aresocial/shared/api";
import { CheckSignUpLinkSchema } from "@aresocial/shared/validations/mobile-auth";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { checkSignUpLink } from "@/lib/services/signup-link";

/**
 * Says what a sign-up link is for, without using it up (#397). Body: `token`,
 * and this device's sign-up `proof` if it has one. A POST, unlike the other
 * link checks, so the proof never ends up in an address or a log.
 */
export const POST = withApi(
  { auth: "none", body: CheckSignUpLinkSchema },
  async ({ body }): Promise<ApiResult<SignUpLinkResponse>> => {
    const result = await checkSignUpLink(body.token, body.proof);
    return result.ok ? apiOk(result.data) : result;
  }
);
