import type { MessageResponse } from "@aresocial/shared/api";
import { ModerationItemParamsSchema, RestoreBodySchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { restoreComment } from "@/lib/services/removed-content";

/** Brings back a comment a moderator removed (#454), with an optional reason its author sees. Needs "manage posts". */
export const POST = withApi(
  { auth: "required", params: ModerationItemParamsSchema, body: RestoreBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(await restoreComment(viewerId, params.id, community.id, body.reason));
  }
);
