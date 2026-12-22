import type { FeedPostData } from "@aresocial/shared/posts";
import { JsonObjectSchema, PostParamsSchema } from "@aresocial/shared/validations/api";
import { apiFail, apiOk, POST_BODY_LIMIT, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { deletePost, getBlockedPostAuthor, getPost, updatePost } from "@/lib/services/posts";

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

/**
 * Edits your own post (#180): `title` and the body (`content` with
 * `bodyLength`, as for creating). `media` changes the media: a link, the
 * full photo list, or `null` for none; leave it out to keep it as it is.
 * `flairId` likewise (#320): a flair id, `null` for none, or left out.
 * Every edit keeps what the post said before. Answers with the post.
 */
export const PATCH = withApi(
  { auth: "required", limit: "postEdit", params: PostParamsSchema, body: JsonObjectSchema, ...POST_BODY_LIMIT },
  async ({ viewerId, params, body }): Promise<ApiResult<FeedPostData>> => {
    const result = await updatePost(viewerId, params.id, {
      title: body.title,
      content: body.content,
      body: body.body,
      bodyLength: body.bodyLength,
      media: "media" in body ? body.media : undefined,
      flairId: "flairId" in body ? body.flairId : undefined,
    });
    if (!result.ok) return result;
    const post = await getPost(params.id, viewerId);
    return post ? apiOk(post) : apiFail("INTERNAL", "Something went wrong.");
  }
);

/** Deletes your own post (#180). */
export const DELETE = withApi(
  { auth: "required", params: PostParamsSchema, okStatus: 204 },
  async ({ viewerId, params }) => deletePost(viewerId, params.id)
);
