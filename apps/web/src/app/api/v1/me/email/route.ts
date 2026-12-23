import type { EmailAddresses, MessageResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { actingPhone } from "@/lib/api/two-factor";
import { getEmailAddresses } from "@/lib/services/email-addresses";
import { cancelEmailChange, requestEmailChange } from "@/lib/services/settings";

/**
 * The account's email addresses (#269, #274), as on the web's Settings → Account.
 *
 * - `GET`: the contact address and the university address, with pending changes.
 * - `POST { email, password, code? }`: emails a confirmation link to a new
 *   contact address. Needs the password, and a code when 2FA is on (#394).
 *   Any domain except the university's; the account keeps its email until
 *   the link is opened, so this session stays signed in. The university
 *   address stays.
 * - `DELETE`: cancels the pending change.
 */
export const GET = withApi({ auth: "required" }, async ({ viewerId }): Promise<ApiResult<EmailAddresses>> =>
  getEmailAddresses(viewerId)
);

export const POST = withApi(
  { auth: "required", body: JsonObjectSchema },
  async ({ viewer, body }): Promise<ApiResult<MessageResponse>> => {
    const result = await requestEmailChange(
      viewer.userId,
      { email: body.email, password: body.password, code: body.code },
      actingPhone(viewer)
    );
    return result.ok ? apiOk({ message: result.message }) : result;
  }
);

export const DELETE = withApi({ auth: "required" }, async ({ viewerId }): Promise<ApiResult<MessageResponse>> => {
  const result = await cancelEmailChange(viewerId);
  return result.ok ? apiOk({ message: result.message }) : result;
});
