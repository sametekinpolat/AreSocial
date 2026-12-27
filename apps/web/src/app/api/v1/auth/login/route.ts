import { readJson } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { mobileLogin } from "@/lib/services/mobile-auth";

/** Mobile sign-in with email/username and password (#160). Body: identifier, password, deviceName, platform. */
export const POST = withApi({ auth: "none" }, async ({ request, ip, appBuild }) =>
  mobileLogin(await readJson(request), ip, appBuild)
);
