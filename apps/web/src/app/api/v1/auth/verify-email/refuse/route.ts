import type { MessageResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { linkToken } from "@/lib/api/email-links";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { refuseSignUp } from "@/lib/services/signup-link";

/** "I didn't sign up" (#397): deletes the unverified sign-up behind the link. Body: `token`. Works signed out. */
export const POST = withApi(
  { auth: "none", body: JsonObjectSchema },
  async ({ body }): Promise<ApiResult<MessageResponse>> => {
    const result = await refuseSignUp(linkToken(body.token));
    return result.ok ? apiOk({ message: result.message }) : result;
  }
);
