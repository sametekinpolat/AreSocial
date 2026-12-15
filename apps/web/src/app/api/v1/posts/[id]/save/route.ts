import type { SaveResponse } from "@aresocial/shared/api";
import { PostParamsSchema, SaveBodySchema } from "@aresocial/shared/validations/api";
import { apiFail, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getBlockedPostAuthor } from "@/lib/services/posts";
import { setPostSaved } from "@/lib/services/saved";

/**
 * Saves or unsaves a post (#108). Body: `{ saved: boolean }`; sets rather
 * than toggles, so the app can safely retry. Same visibility as GET: a post
 * by someone the viewer blocked is a 403, anything else they can't see a 404.
 */
export const PUT = withApi(
  { auth: "required", limit: "save", params: PostParamsSchema, body: SaveBodySchema },
  async ({ viewerId, params, body }): Promise<ApiResult<SaveResponse>> => {
    const result = await setPostSaved(viewerId, params.id, body.saved);
    if (!result.ok && result.code === "NOT_FOUND") {
      if (await getBlockedPostAuthor(params.id, viewerId)) {
        return apiFail("FORBIDDEN", "You blocked the author of this post. Unblock them to save it.");
      }
      return apiFail("NOT_FOUND", "This post doesn't exist or was removed.");
    }
    return result;
  }
);
