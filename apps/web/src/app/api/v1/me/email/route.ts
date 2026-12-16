import type { MessageResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { cancelEmailChange, requestEmailChange } from "@/lib/services/settings";

/**
 * Changing your email (#269), as on the web's Settings → Account.
 *
 * - `POST { email }`: emails a confirmation link to the new address. The
 *   account keeps its email until the link is opened, so this session stays
 *   signed in.
 * - `DELETE`: cancels the pending change.
 */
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
