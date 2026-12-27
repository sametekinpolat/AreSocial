import type { AppConfig } from "@aresocial/shared/university";
import { appBuilds } from "@/lib/app-builds";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { supportEmail } from "@/lib/support";
import { appConfig } from "@/lib/university";
import { getUploadSwitches } from "@/lib/services/upload-switches";

/**
 * Public settings the app's forms need: the university email domains for the
 * live sign-up check and the staff subset (#274), and which uploads are on
 * right now (#331), and the support address for people who can't get in
 * (#350), and which app builds work (#432). Never hard-coded twice. Every app
 * build ever shared must be able to read it: only add optional fields.
 */
export const GET = withApi(
  { auth: "none", anyBuild: true },
  async (): Promise<ApiResult<AppConfig>> => apiOk({ ...appConfig(), uploads: await getUploadSwitches(), supportEmail: supportEmail(), builds: appBuilds() })
);
