import type { VoteResponse } from "@aresocial/shared/api";
import { PostParamsSchema, VoteBodySchema } from "@aresocial/shared/validations/api";
import { apiFail, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getBlockedPostAuthor, setPostVote } from "@/lib/services/posts";

/**
 * Sets the viewer's vote on a post (#176). Body: `{ value: 1 | -1 | 0 }`.
 * Idempotent, so the app can safely retry. Same visibility as GET: a post by
 * someone the viewer blocked is a 403, anything else they can't see a 404.
 */
export const PUT = withApi(
  { auth: "required", limit: "vote", params: PostParamsSchema, body: VoteBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<VoteResponse>> => {
    const result = await setPostVote(viewerId, params.id, body.value);
    if (!result.ok && result.code === "NOT_FOUND") {
      if (await getBlockedPostAuthor(params.id, viewerId)) {
        return apiFail("FORBIDDEN", "You blocked the author of this post. Unblock them to vote.");
      }
      return apiFail("NOT_FOUND", "This post doesn't exist or was removed.");
    }
    return result;
  }
);
