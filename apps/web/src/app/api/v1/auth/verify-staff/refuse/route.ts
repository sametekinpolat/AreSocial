import type { MessageResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { linkToken } from "@/lib/api/email-links";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { refuseStaffVerification } from "@/lib/services/staff-verification";

/** "I didn't ask for this" (#393): ends the request behind the link. Body: `token`. Works signed out. */
export const POST = withApi(
  { auth: "none", body: JsonObjectSchema },
  async ({ body }): Promise<ApiResult<MessageResponse>> => {
    const result = await refuseStaffVerification(linkToken(body.token));
    return result.ok ? apiOk({ message: result.message }) : result;
  }
);
