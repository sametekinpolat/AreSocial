import type { DraftChanged } from "@aresocial/shared/client-key";
import type { FeedPostData } from "@aresocial/shared/posts";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiFail, apiOk, POST_BODY_LIMIT, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { createPost, getPost } from "@/lib/services/posts";

/**
 * Creates a post (#180). Body, as the web composer sends it:
 * - `title`, and `communityId` (a community you've joined),
 * - `content`: the body as a `RichTextDoc` (sanitized on the server), with
 *   `bodyLength`, the editor's plain-text length, so a body lost on the way
 *   is refused instead of saved empty,
 * - `media`: optional, `{ kind: "link", url }` or `{ kind: "photos", uploadIds }`
 *   with ids from `/api/v1/media/uploads` that are ready,
 * - `flairId`: optional, one of the community's active flairs (#320);
 *   required when the community says so (`GET /communities/{name}/flairs`).
 * - `clientKey`: optional UUID, one per draft (#369). The same key again answers
 *   with the post it created, and `draftChanged` when the draft differs from it.
 * Same rules and messages as the web (`createPost`). Answers with the post.
 */
export const POST = withApi(
  { auth: "required", limit: "post", body: JsonObjectSchema, okStatus: 201, ...POST_BODY_LIMIT },
  async ({ viewerId, body }): Promise<ApiResult<FeedPostData & DraftChanged>> => {
    const result = await createPost(viewerId, {
      title: body.title,
      content: body.content,
      body: body.body,
      bodyLength: body.bodyLength,
      media: body.media,
      communityId: body.communityId,
      flairId: body.flairId,
      clientKey: body.clientKey,
    });
    if (!result.ok) return result;
    const post = await getPost(result.data.postId, viewerId);
    return post ? apiOk({ ...post, draftChanged: result.data.draftChanged }) : apiFail("INTERNAL", "Something went wrong.");
  }
);
