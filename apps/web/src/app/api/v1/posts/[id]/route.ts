import type { FeedPostData } from "@aresocial/shared/posts";
import { PostParamsSchema } from "@aresocial/shared/validations/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getBlockedPostAuthor, getPost } from "@/lib/services/posts";

const NOT_FOUND = "This post doesn't exist or was removed.";

/**
 * One visible post (#161). Like the web, a post by someone the viewer blocked
 * is a 403 (so the app can offer to unblock); one by someone who blocked the
 * viewer is a plain 404.
 */
export const GET = withApi(
  { auth: "optional", params: PostParamsSchema },
  async ({ viewerId, params }): Promise<ApiResult<FeedPostData>> => {
    const post = await getPost(params.id, viewerId);
    if (post) return apiOk(post);
    if (await getBlockedPostAuthor(params.id, viewerId)) {
      return apiFail("FORBIDDEN", "You blocked the author of this post. Unblock them to see it.");
    }
    return apiFail("NOT_FOUND", NOT_FOUND);
  }
);
