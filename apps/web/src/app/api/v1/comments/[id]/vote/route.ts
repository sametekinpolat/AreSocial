import type { VoteResponse } from "@aresocial/shared/api";
import { CommentParamsSchema, VoteBodySchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { setCommentVote } from "@/lib/services/comments";

/**
 * Sets your vote on a comment (#178). Body: `{ value: 1 | -1 | 0 }`.
 * Idempotent. Deleted comments, hidden posts and blocks either way are 404.
 */
export const PUT = withApi(
  { auth: "required", limit: "vote", params: CommentParamsSchema, body: VoteBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<VoteResponse>> => setCommentVote(viewerId, params.id, body.value)
);
