import type { EmailAddresses, MessageResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getEmailAddresses } from "@/lib/services/email-addresses";
import { cancelEmailChange, requestEmailChange } from "@/lib/services/settings";

/** The account's contact and university addresses (#274). */
export const GET = withApi({ auth: "required" }, async ({ viewerId }): Promise<ApiResult<EmailAddresses>> =>
  getEmailAddresses(viewerId)
);

/**
 * Adds a personal contact address (#274). Body: email. Any domain except
 * the university's; it becomes the contact address once its emailed link
 * is opened. The university address stays.
 */
export const POST = withApi(
  { auth: "required", body: JsonObjectSchema },
  async ({ viewerId, body }): Promise<ApiResult<MessageResponse>> => {
    const result = await requestEmailChange(viewerId, { email: body.email });
    return result.ok ? apiOk({ message: result.message }) : result;
  }
);

/** Cancels a contact address change that is waiting for its link. */
export const DELETE = withApi({ auth: "required", okStatus: 204 }, async ({ viewerId }) => cancelEmailChange(viewerId));
