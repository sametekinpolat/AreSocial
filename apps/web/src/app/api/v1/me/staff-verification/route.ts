import type { MessageResponse, StaffVerificationRequestResponse, StaffVerificationResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import {
  cancelStaffVerification,
  getStaffVerificationState,
  requestStaffVerification,
} from "@/lib/services/staff-verification";

/**
 * University staff verification (#138, #269), the web's "University staff" card.
 *
 * - `GET`: titles to pick from, your title, a pending link.
 * - `POST { badgeId, email }`: grants the title at once when the staff
 *   address is your verified account email, otherwise emails a link to it.
 * - `DELETE`: cancels a pending link.
 */
export const GET = withApi({ auth: "required" }, async ({ viewerId }): Promise<ApiResult<StaffVerificationResponse>> => {
  const state = await getStaffVerificationState(viewerId);
  return apiOk({ ...state, pending: state.pending && { ...state.pending, expires: state.pending.expires.toISOString() } });
});

export const POST = withApi(
  { auth: "required", body: JsonObjectSchema },
  async ({ viewerId, body }): Promise<ApiResult<StaffVerificationRequestResponse>> => {
    const result = await requestStaffVerification(viewerId, { badgeId: body.badgeId, email: body.email });
    return result.ok ? apiOk({ granted: result.data.granted, message: result.message }) : result;
  }
);

export const DELETE = withApi({ auth: "required" }, async ({ viewerId }): Promise<ApiResult<MessageResponse>> => {
  const result = await cancelStaffVerification(viewerId);
  return result.ok ? apiOk({ message: result.message }) : result;
});
