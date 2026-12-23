import type { MessageEligibility } from "@aresocial/shared/api";
import { UserParamsSchema } from "@aresocial/shared/validations/messages";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { canMessage } from "@/lib/services/messages";

/**
 * `GET /api/v1/messages/can-message/{userId}` (#59): whether you can message
 * them, for the Message button on a profile; `reason` explains a disabled one.
 */
export const GET = withApi(
  { auth: "required", params: UserParamsSchema },
  async ({ viewerId, params }): Promise<ApiResult<MessageEligibility>> => apiOk(await canMessage(viewerId, params.userId))
);
