import type { LinkPreviewState } from "@aresocial/shared/api";
import { LinkPreviewBodySchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { requestLinkPreview } from "@/lib/services/link-previews";

/**
 * Asks for a link's preview while composing (#180). Body: `url`. Previews
 * are shared per link and fetched in the background: poll `GET .../{id}`
 * while it's pending. Posting never waits for it.
 */
export const POST = withApi(
  { auth: "required", body: LinkPreviewBodySchema },
  async ({ viewerId, body }): Promise<ApiResult<LinkPreviewState>> => requestLinkPreview(viewerId, body.url)
);
