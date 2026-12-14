import type { SaveResponse } from "@aresocial/shared/api";
import { CommentParamsSchema, SaveBodySchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { setCommentSaved } from "@/lib/services/comments";

/**
 * Saves or unsaves a comment (#178). Body: `{ saved: boolean }`; sets rather
 * than toggles. Deleted comments, hidden posts and blocks either way are 404.
 */
export const PUT = withApi(
  { auth: "required", limit: "save", params: CommentParamsSchema, body: SaveBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<SaveResponse>> => setCommentSaved(viewerId, params.id, body.saved)
);
