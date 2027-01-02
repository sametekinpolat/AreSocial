import type { MessageResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { requestPasswordReset } from "@/lib/services/password-reset";

/**
 * Emails a password reset link (#170). Body: email. Same answer whether or
 * not the account exists. The link opens the app when it can, otherwise the website.
 */
export const POST = withApi(
  { auth: "none", body: JsonObjectSchema },
  async ({ body, ip }): Promise<ApiResult<MessageResponse>> => {
    const result = await requestPasswordReset({ email: body.email }, ip);
    return result.ok ? apiOk({ message: result.message }) : result;
  }
);
