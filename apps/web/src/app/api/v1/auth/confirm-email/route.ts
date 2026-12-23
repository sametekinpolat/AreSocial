import type { EmailLinkResponse, ConfirmEmailResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { LINK_LOGIN_REQUIRED, linkToken } from "@/lib/api/email-links";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { checkEmailChange, confirmEmailChange } from "@/lib/services/settings";

/**
 * Email-change links in the app (#272): `contact` (sign-in email) or `membership` (university email, #274).
 *
 * - `GET ?token=`: says what the link is for, without using it up.
 * - `POST { token }`: confirms it, signed in as the account that asked (#393).
 */
export const GET = withApi({ auth: "optional" }, async ({ request, viewerId }): Promise<ApiResult<EmailLinkResponse>> => {
  const result = await checkEmailChange(linkToken(new URL(request.url).searchParams.get("token")), viewerId);
  return result.ok ? apiOk(result.data) : result;
});

export const POST = withApi(
  // Not "required": older apps send no token here, and need to hear what to do instead.
  { auth: "optional", body: JsonObjectSchema },
  async ({ body, viewerId }): Promise<ApiResult<ConfirmEmailResponse>> => {
    if (!viewerId) return LINK_LOGIN_REQUIRED;
    const result = await confirmEmailChange(viewerId, linkToken(body.token));
    return result.ok ? apiOk({ ...result.data, message: result.message }) : result;
  }
);
