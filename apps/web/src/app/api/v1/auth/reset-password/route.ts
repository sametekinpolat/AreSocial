import type { MessageResponse, PasswordResetLinkResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { linkToken } from "@/lib/api/email-links";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { checkPasswordResetToken, resetPassword } from "@/lib/services/password-reset";

/**
 * Password reset links in the app (#272).
 *
 * - `GET ?token=`: checks the link without using it up, and says which
 *   account it is for and the minimum length.
 * - `POST { token, password, confirm }`: saves the password, uses up the
 *   link and ends every session, like the web.
 */
export const GET = withApi({ auth: "none" }, async ({ request }): Promise<ApiResult<PasswordResetLinkResponse>> => {
  const result = await checkPasswordResetToken(linkToken(new URL(request.url).searchParams.get("token")));
  return result.ok ? apiOk(result.data) : result;
});

export const POST = withApi(
  { auth: "none", body: JsonObjectSchema },
  async ({ body }): Promise<ApiResult<MessageResponse>> => {
    const result = await resetPassword(linkToken(body.token), { password: body.password, confirm: body.confirm });
    return result.ok ? apiOk({ message: result.message }) : result;
  }
);
