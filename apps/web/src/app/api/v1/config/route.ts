import type { AppConfig } from "@aresocial/shared/university";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { appConfig } from "@/lib/university";

/**
 * Public settings the app's forms need (#274): the university email domains
 * for the live sign-up check, and the staff subset. Never hard-coded twice.
 */
export const GET = withApi({ auth: "none" }, async (): Promise<ApiResult<AppConfig>> => apiOk(appConfig()));
