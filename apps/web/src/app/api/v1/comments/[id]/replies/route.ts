import type { CommentReplies } from "@aresocial/shared/comments";
import { CommentParamsSchema, RepliesQuerySchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getCommentReplies } from "@/lib/services/comments";

/**
 * More replies to a comment (#205), for "Show N more replies": up to 20,
 * oldest first, after the reply `?after=` (the newest one the client loaded
 * from the server), each with its first replies, flat. Same visibility as
 * the comment's post.
 */
export const GET = withApi(
  { auth: "optional", params: CommentParamsSchema, query: RepliesQuerySchema },
  async ({ viewerId, params, query }): Promise<ApiResult<CommentReplies>> => getCommentReplies(params.id, viewerId, query.after)
);
