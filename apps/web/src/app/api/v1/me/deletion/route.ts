import type { DeletionPlanResponse, DeletionScheduledResponse, MessageResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { cancelAccountDeletion, getDeletionPlan, requestAccountDeletion } from "@/lib/services/account-deletion";

/**
 * Deleting your account from the app (#144), with the website's rules.
 *
 * - `GET`: what deleting would do (owned communities and who gets them, the
 *   global moderator role).
 * - `POST`: `{ confirmUsername, password, removeContent }`. Ends every
 *   session, this one included. Accounts without a password delete on the
 *   website, where they can sign in again with their linked account.
 * - `DELETE`: cancels a pending deletion. Works while deletion is pending.
 */
export const GET = withApi(
  { auth: "required" },
  ({ viewerId }): Promise<ApiResult<DeletionPlanResponse>> => getDeletionPlan(viewerId)
);

export const POST = withApi(
  { auth: "required", body: JsonObjectSchema },
  async ({ viewerId, body }): Promise<ApiResult<DeletionScheduledResponse>> => {
    const plan = await getDeletionPlan(viewerId);
    if (plan.ok && !plan.data.hasPassword) {
      return apiFail("FORBIDDEN", "Your account has no password. Delete it on the website under Settings → Account.");
    }
    const result = await requestAccountDeletion(viewerId, body);
    return result.ok ? apiOk({ scheduledAt: result.data.scheduledAt, message: result.message }) : result;
  }
);

export const DELETE = withApi(
  { auth: "required", allowPendingDeletion: true },
  async ({ viewerId }): Promise<ApiResult<MessageResponse>> => {
    const result = await cancelAccountDeletion(viewerId);
    return result.ok ? apiOk({ message: result.message }) : result;
  }
);
