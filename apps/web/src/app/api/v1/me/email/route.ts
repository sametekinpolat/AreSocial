import type { EmailAddresses, MessageResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getEmailAddresses } from "@/lib/services/email-addresses";
import { cancelEmailChange, requestEmailChange } from "@/lib/services/settings";

/**
 * The account's email addresses (#269, #274), as on the web's Settings → Account.
 *
 * - `GET`: the contact address and the university address, with pending changes.
 * - `POST { email }`: emails a confirmation link to a new contact address.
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
  async ({ viewerId, body }): Promise<ApiResult<MessageResponse>> => {
    const result = await requestEmailChange(viewerId, { email: body.email });
    return result.ok ? apiOk({ message: result.message }) : result;
  }
);

export const DELETE = withApi({ auth: "required" }, async ({ viewerId }): Promise<ApiResult<MessageResponse>> => {
  const result = await cancelEmailChange(viewerId);
  return result.ok ? apiOk({ message: result.message }) : result;
});
