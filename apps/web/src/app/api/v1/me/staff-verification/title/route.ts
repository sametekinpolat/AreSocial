import type { MessageResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { changeStaffTitle } from "@/lib/services/staff-verification";

/** A self-verified staff member switches title without verifying again (#138, #269). Body: `{ badgeId }`. */
export const PUT = withApi(
  { auth: "required", body: JsonObjectSchema },
  async ({ viewerId, body }): Promise<ApiResult<MessageResponse>> => {
    const result = await changeStaffTitle(viewerId, { badgeId: body.badgeId });
    return result.ok ? apiOk({ message: result.message }) : result;
  }
);
