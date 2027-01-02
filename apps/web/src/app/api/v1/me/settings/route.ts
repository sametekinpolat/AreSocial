import type { MySettingsResponse } from "@aresocial/shared/api";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { namedProviders } from "@/lib/auth-providers";
import { getAccountSettings } from "@/lib/services/settings";

/** What the app's Settings screens show (#269): the web's Settings → Profile, Account and Preferences. */
export const GET = withApi({ auth: "required" }, async ({ viewerId }): Promise<ApiResult<MySettingsResponse>> => {
  const s = await getAccountSettings(viewerId);
  if (!s) return apiFail("UNAUTHORIZED", "You have been signed out. Please sign in again.");
  return apiOk({
    username: s.username,
    name: s.name,
    email: s.email,
    emailVerified: s.emailVerified !== null,
    pendingEmail: s.pendingEmail,
    image: s.image,
    bannerImageUrl: s.bannerImageUrl,
    createdAt: s.createdAt.toISOString(),
    postKarma: s.postKarma,
    commentKarma: s.commentKarma,
    hasPassword: s.hasPassword,
    linkedProviders: namedProviders(s.linkedProviders),
    theme: s.theme,
  });
});
