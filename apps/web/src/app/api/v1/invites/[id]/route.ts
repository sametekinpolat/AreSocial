import type { InviteResponse } from "@aresocial/shared/api";
import { InviteAnswerBodySchema, InviteParamsSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { respondToInvite } from "@/lib/services/communities";

/**
 * Accepts (joins) or declines a community invite sent to you (#163), with
 * the web's rules: accepting is joining, so bans and closed communities
 * still apply (#212). `CONFLICT` once it has been answered; `FORBIDDEN` for
 * someone else's invite. Shares the web's join and leave rate limit.
 */
export const PUT = withApi(
  { auth: "required", limit: "membership", params: InviteParamsSchema, body: InviteAnswerBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<InviteResponse>> => {
    const result = await respondToInvite(viewerId, params.id, body.accept);
    return result.ok ? apiOk({ status: body.accept ? "ACCEPTED" : "REJECTED", message: result.message }) : result;
  }
);
