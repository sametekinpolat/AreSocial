import type { VerificationSentResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { registerUser } from "@/lib/services/account";

/**
 * Creates a password account and emails a verification link (#170). Body:
 * email, username, password, confirmPassword. No tokens: verify, then sign in.
 */
export const POST = withApi(
  { auth: "none", body: JsonObjectSchema, okStatus: 201 },
  async ({ body, ip }): Promise<ApiResult<VerificationSentResponse>> => {
    const result = await registerUser(body, ip);
    return result.ok ? apiOk(result.data) : result;
  }
);
