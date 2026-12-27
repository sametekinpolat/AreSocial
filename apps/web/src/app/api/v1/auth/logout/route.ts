import { readJson } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { mobileLogout } from "@/lib/services/mobile-auth";

/** Ends this device's session (#160). Body: refreshToken. Works with an expired access token. */
export const POST = withApi({ auth: "none", anyBuild: true, okStatus: 204 }, async ({ request }) => mobileLogout(await readJson(request)));
