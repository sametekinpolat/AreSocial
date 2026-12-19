import type { ConfirmEmailResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { linkToken } from "@/lib/api/email-links";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { confirmEmailChange } from "@/lib/services/settings";

/**
 * Opens an email-change link in the app (#272). Body: `token`. Works signed
 * out: the token says whose address changes. `kind` is `contact` (sign-in
 * email) or `membership` (university email, #274).
 */
export const POST = withApi(
  { auth: "none", body: JsonObjectSchema },
  async ({ body }): Promise<ApiResult<ConfirmEmailResponse>> => {
    const result = await confirmEmailChange(linkToken(body.token));
    return result.ok ? apiOk({ ...result.data, message: result.message }) : result;
  }
);
