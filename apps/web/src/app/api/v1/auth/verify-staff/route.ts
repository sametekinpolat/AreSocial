import type { EmailLinkResponse, StaffConfirmedResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { LINK_LOGIN_REQUIRED, linkToken } from "@/lib/api/email-links";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { checkStaffVerification, confirmStaffVerification } from "@/lib/services/staff-verification";

/**
 * Staff verification links in the app (#138, #272).
 *
 * - `GET ?token=`: says what the link is for, without using it up.
 * - `POST { token }`: confirms it, signed in as the account that asked (#393).
 */
export const GET = withApi({ auth: "optional" }, async ({ request, viewerId }): Promise<ApiResult<EmailLinkResponse>> => {
  const result = await checkStaffVerification(linkToken(new URL(request.url).searchParams.get("token")), viewerId);
  return result.ok ? apiOk(result.data) : result;
});

export const POST = withApi(
  // Not "required": older apps send no token here, and need to hear what to do instead.
  { auth: "optional", body: JsonObjectSchema },
  async ({ body, viewerId }): Promise<ApiResult<StaffConfirmedResponse>> => {
    if (!viewerId) return LINK_LOGIN_REQUIRED;
    const result = await confirmStaffVerification(viewerId, linkToken(body.token));
    return result.ok ? apiOk({ title: result.data.title, message: result.message }) : result;
  }
);
