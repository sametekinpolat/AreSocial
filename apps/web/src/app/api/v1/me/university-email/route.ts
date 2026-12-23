import type { MessageResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { actingPhone } from "@/lib/api/two-factor";
import { cancelMembershipChange, requestMembershipChange } from "@/lib/services/settings";

/**
 * Changes the university (membership) address (#274), e.g. student to
 * staff. Body: email, which must be another university address, password,
 * and code when 2FA is on (#394); the address takes over once its emailed
 * link is opened. Never says which account holds an
 * address that can't be used.
 */
export const POST = withApi(
  { auth: "required", body: JsonObjectSchema },
  async ({ viewer, body }): Promise<ApiResult<MessageResponse>> => {
    const result = await requestMembershipChange(
      viewer.userId,
      { email: body.email, password: body.password, code: body.code },
      actingPhone(viewer)
    );
    return result.ok ? apiOk({ message: result.message }) : result;
  }
);

/** Cancels a university address change that is waiting for its link. */
export const DELETE = withApi({ auth: "required", okStatus: 204 }, async ({ viewerId }) => cancelMembershipChange(viewerId));
