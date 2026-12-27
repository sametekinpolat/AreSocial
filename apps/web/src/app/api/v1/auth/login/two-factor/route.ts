import { readJson } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { mobileLoginTwoFactor } from "@/lib/services/mobile-auth";

/**
 * The code step of a mobile sign-in (#348). Body: challenge (from
 * `/auth/login`), code (6 digits, or a recovery code) and rememberDevice.
 */
export const POST = withApi({ auth: "none" }, async ({ request, ip, appBuild }) =>
  mobileLoginTwoFactor(await readJson(request), ip, appBuild)
);
