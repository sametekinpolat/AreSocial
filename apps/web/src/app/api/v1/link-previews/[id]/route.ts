import type { LinkPreviewState } from "@aresocial/shared/api";
import { LinkPreviewParamsSchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getLinkPreviewState } from "@/lib/services/link-previews";

/** A link preview's state (#180), for polling after `POST /api/v1/link-previews`. */
export const GET = withApi(
  { auth: "required", params: LinkPreviewParamsSchema },
  async ({ params }): Promise<ApiResult<LinkPreviewState>> => getLinkPreviewState(params.id)
);
