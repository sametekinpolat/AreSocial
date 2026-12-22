import type { ProfilePrivacyResponse } from "@aresocial/shared/api";
import { ProfilePrivacySchema } from "@aresocial/shared/validations/profile-privacy";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getProfilePrivacy, setProfilePrivacy } from "@/lib/services/profile-privacy";

/** `GET /api/v1/me/profile-privacy` (#317): Settings → Privacy → Profile visibility. */
export const GET = withApi(
  { auth: "required" },
  async ({ viewerId }): Promise<ApiResult<ProfilePrivacyResponse>> => apiOk(await getProfilePrivacy(viewerId))
);

/** `PUT /api/v1/me/profile-privacy`: any of `hidePosts`, `hideComments`, `hideCommunities`; the rest keep their value. */
export const PUT = withApi(
  { auth: "required", body: ProfilePrivacySchema },
  ({ viewerId, body }): Promise<ApiResult<ProfilePrivacyResponse>> => setProfilePrivacy(viewerId, body)
);
