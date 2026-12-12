import type { MessageResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { resendVerificationEmail } from "@/lib/services/account";

/** Sends a new verification link (#170). Body: email. Same answer whether or not the account exists. */
export const POST = withApi(
  { auth: "none", body: JsonObjectSchema },
  async ({ body, ip }): Promise<ApiResult<MessageResponse>> => {
    const result = await resendVerificationEmail(typeof body.email === "string" ? body.email : "", ip);
    return result.ok ? apiOk({ message: result.message }) : result;
  }
);
