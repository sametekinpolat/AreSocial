import type { ProfileImagesResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { applyProfileImages } from "@/lib/services/media";

/**
 * Sets your avatar and/or banner (#269). Body: `{ avatarId?, bannerId? }`,
 * ids of finished `/media/uploads` with purpose AVATAR or BANNER, like the
 * web's Settings → Profile. The images they replace are deleted.
 */
export const PUT = withApi(
  { auth: "required", body: JsonObjectSchema },
  async ({ viewerId, body }): Promise<ApiResult<ProfileImagesResponse>> => {
    const result = await applyProfileImages(viewerId, { avatarId: body.avatarId, bannerId: body.bannerId });
    return result.ok ? apiOk({ ...result.data, message: result.message }) : result;
  }
);
