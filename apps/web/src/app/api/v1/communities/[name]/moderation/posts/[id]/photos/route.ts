import type { HiddenPhotosResponse } from "@aresocial/shared/api";
import { ModerationItemParamsSchema } from "@aresocial/shared/validations/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { findModeratedCommunity } from "@/lib/api/moderation";
import { withApi } from "@/lib/api/with-api";
import { getRemovedPostMedia } from "@/lib/services/media";
import { prisma } from "@/lib/prisma";

/**
 * A removed post's photos (#270), as short-lived signed URLs, for moderators
 * who may manage posts: the web's "View photos". The app must not cache them.
 */
export const GET = withApi(
  { auth: "required", params: ModerationItemParamsSchema },
  async ({ viewerId, params }): Promise<ApiResult<HiddenPhotosResponse>> => {
    const community = await findModeratedCommunity(params.name, viewerId);
    if ("ok" in community) return community;
    const post = await prisma.post.findUnique({ where: { id: params.id }, select: { communityId: true } });
    if (post?.communityId !== community.id) return apiFail("NOT_FOUND", "Post not found.");
    const result = await getRemovedPostMedia(viewerId, params.id);
    if (!result.ok) return result;
    return apiOk({
      items: result.data.items.map(({ id, url, width, height, alt }) => ({ id, url, width, height, alt })),
      withheld: result.data.withheld,
    });
  }
);
