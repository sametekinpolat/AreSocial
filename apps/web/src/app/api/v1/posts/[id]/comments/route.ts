import type { DraftChanged } from "@aresocial/shared/client-key";
import type { CommentData, CommentsPage } from "@aresocial/shared/comments";
import { CommentsQuerySchema, CreateCommentBodySchema, PostParamsSchema } from "@aresocial/shared/validations/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { createComment, getComment, getPostComments } from "@/lib/services/comments";
import { postAccess } from "@/lib/services/posts";

const NOT_FOUND = "This post doesn't exist or was removed.";
const BLOCKED = "You blocked the author of this post. Unblock them to see it.";

/**
 * A post's comments (#178), a page at a time (#205): top-level comments in
 * `sort` order (best, new, old), each with its first replies, flat. Build
 * the tree with `buildCommentTree`; `replyCount` says how many replies each
 * comment has, and `GET /comments/{id}/replies` loads the rest. Same
 * visibility as the post. Deleted and removed comments carry no text,
 * author or votes.
 */
export const GET = withApi(
  { auth: "optional", params: PostParamsSchema, query: CommentsQuerySchema },
  async ({ viewerId, params, query }): Promise<ApiResult<CommentsPage>> => {
    const access = await postAccess(params.id, viewerId);
    if (access === "blocked") return apiFail("FORBIDDEN", BLOCKED);
    if (access === "missing") return apiFail("NOT_FOUND", NOT_FOUND);
    return getPostComments(params.id, viewerId, query);
  }
);

/**
 * Adds a comment or a reply (#178). Body: `content` (the editor's document,
 * #156) or Markdown `body`, optional `parentCommentId`, optional `clientKey`
 * (#369, like `POST /posts`).
 * Same rules as the web: bans and mutes, blocks either way, `COMMENT_LIMITS`.
 */
export const POST = withApi(
  { auth: "required", limit: "comment", params: PostParamsSchema, body: CreateCommentBodySchema, okStatus: 201 },
  async ({ viewerId, params, body }): Promise<ApiResult<CommentData & DraftChanged>> => {
    const result = await createComment(viewerId, {
      postId: params.id,
      content: body.content,
      body: body.body,
      parentCommentId: body.parentCommentId,
      clientKey: body.clientKey,
    });
    if (!result.ok) return result;
    const comment = await getComment(result.data.commentId, viewerId);
    return comment ? apiOk({ ...comment, draftChanged: result.data.draftChanged }) : apiFail("INTERNAL", "Something went wrong.");
  }
);
