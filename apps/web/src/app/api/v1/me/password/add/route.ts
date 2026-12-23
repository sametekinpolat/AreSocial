import type { MessageResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { addPassword } from "@/lib/services/sign-in-methods";

/**
 * Adds a password to an account that signs in only with a linked provider
 * (#269), like Settings → Account on the web. Body: password, confirm.
 * No session ends.
 */
export const POST = withApi(
  { auth: "required", body: JsonObjectSchema },
  async ({ viewerId, body }): Promise<ApiResult<MessageResponse>> => {
    const result = await addPassword(viewerId, { password: body.password, confirm: body.confirm });
    return result.ok ? apiOk({ message: result.message }) : result;
  }
);
