import type { MessageResponse } from "@aresocial/shared/api";
import { ModerationItemParamsSchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { asMessage, findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { removeLinkPreviewImage } from "@/lib/services/moderation";

/**
 * Global moderators only (#104): removes the post's link preview image from
 * every post with that link, in every community. Kept as evidence.
 */
export const DELETE = withApi(
  { auth: "required", params: ModerationItemParamsSchema },
  async ({ viewerId, params }): Promise<ApiResult<MessageResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    return asMessage(await removeLinkPreviewImage(viewerId, params.id));
  }
);
