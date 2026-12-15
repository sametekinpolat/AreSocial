import type { UploadStatus } from "@aresocial/shared/api";
import { UploadParamsSchema } from "@aresocial/shared/validations/api";
import type { ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { completeUpload } from "@/lib/services/media";

/** Says the file is uploaded (#180), so processing starts. Poll `GET /api/v1/media/uploads?ids=` until it's ready. */
export const POST = withApi(
  { auth: "required", params: UploadParamsSchema },
  async ({ viewerId, params }): Promise<ApiResult<UploadStatus>> => completeUpload(viewerId, params.id)
);
