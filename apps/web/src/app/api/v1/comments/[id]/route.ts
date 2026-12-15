import type { CommentData } from "@aresocial/shared/comments";
import { CommentParamsSchema, EditCommentBodySchema } from "@aresocial/shared/validations/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { deleteComment, editComment, getComment } from "@/lib/services/comments";

/** Edits your own comment (#178). Body: `content` (#156) or Markdown `body`. Keeps the old version in the edit history. */
export const PATCH = withApi(
  { auth: "required", limit: "comment", params: CommentParamsSchema, body: EditCommentBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<CommentData>> => {
    const result = await editComment(viewerId, params.id, body);
    if (!result.ok) return result;
    const comment = await getComment(params.id, viewerId);
    return comment ? apiOk(comment) : apiFail("INTERNAL", "Something went wrong.");
  }
);

/** Deletes your own comment (#178). It then shows as "Deleted comment", without text or author. */
export const DELETE = withApi(
  { auth: "required", params: CommentParamsSchema, okStatus: 204 },
  async ({ viewerId, params }) => deleteComment(viewerId, params.id)
);
