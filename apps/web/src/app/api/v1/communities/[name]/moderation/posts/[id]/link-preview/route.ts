import type { MessageResponse } from "@aresocial/shared/api";
import { LinkPreviewHiddenBodySchema, ModerationItemParamsSchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { setPostLinkPreviewHidden } from "@/lib/services/moderation";

/**
 * Hides (`{ hidden: true }`) or shows a post's link preview (#104). Only
 * this post changes, and while hidden the author can't turn it back on.
 * Needs "manage posts".
 */
export const PUT = withApi(
  { auth: "required", params: ModerationItemParamsSchema, body: LinkPreviewHiddenBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(await setPostLinkPreviewHidden(viewerId, params.id, community.id, body.hidden));
  }
);
