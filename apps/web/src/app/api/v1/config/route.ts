import type { AppConfig } from "@aresocial/shared/university";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { appConfig } from "@/lib/university";
import { getUploadSwitches } from "@/lib/services/upload-switches";

/**
 * Public settings the app's forms need: the university email domains for the
 * live sign-up check and the staff subset (#274), and which uploads are on
 * right now (#331). Never hard-coded twice.
 */
export const GET = withApi(
  { auth: "none" },
  async (): Promise<ApiResult<AppConfig>> => apiOk({ ...appConfig(), uploads: await getUploadSwitches() })
);
