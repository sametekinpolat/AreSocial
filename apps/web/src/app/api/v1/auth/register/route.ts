import type { VerificationSentResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { registerUser } from "@/lib/services/account";
import { newSignupProof } from "@/lib/services/signup-proof";

/**
 * Creates a password account and emails a verification link (#170). Body:
 * email, username, password, confirmPassword. No tokens: verify, then sign in.
 *
 * The answer carries `signupProof`, the app's version of the web's
 * same-browser cookie (#155, #306): the link opened in this app signs in,
 * and the waiting screen can ask whether the email is verified. Given on
 * every successful answer, so it doesn't reveal whether the email had an
 * account.
 */
export const POST = withApi(
  { auth: "none", body: JsonObjectSchema, okStatus: 201 },
  async ({ body, ip }): Promise<ApiResult<VerificationSentResponse>> => {
    const signupProof = newSignupProof();
    const result = await registerUser(body, ip, { signupProof });
    return result.ok ? apiOk({ ...result.data, signupProof }) : result;
  }
);
