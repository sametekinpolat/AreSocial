import type { StaffConfirmedResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { linkToken } from "@/lib/api/email-links";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { confirmStaffVerification } from "@/lib/services/staff-verification";

/** Opens a staff verification link in the app (#138, #272). Body: `token`. Works signed out. */
export const POST = withApi(
  { auth: "none", body: JsonObjectSchema },
  async ({ body }): Promise<ApiResult<StaffConfirmedResponse>> => {
    const result = await confirmStaffVerification(linkToken(body.token));
    return result.ok ? apiOk({ title: result.data.title, message: result.message }) : result;
  }
);
