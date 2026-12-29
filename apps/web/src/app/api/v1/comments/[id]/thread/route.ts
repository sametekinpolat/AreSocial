import type { CommentThread } from "@aresocial/shared/comments";
import { CommentParamsSchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getCommentThread } from "@/lib/services/comments";

/**
 * The conversation around a comment (#419), for a link to it: the comments it
 * answers, the comment, and the first replies of each, flat. Add it to the
 * post's normal list with `addThread`. Same visibility as the comment's post.
 */
export const GET = withApi(
  { auth: "optional", params: CommentParamsSchema },
  async ({ viewerId, params }): Promise<ApiResult<CommentThread>> => getCommentThread(params.id, viewerId)
);
