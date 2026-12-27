import { readJson } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { mobileRefresh } from "@/lib/services/mobile-auth";

/** Swaps a refresh token for new tokens (#160). Store the new refresh token: the old one stops working. */
export const POST = withApi({ auth: "none" }, async ({ request, ip, appBuild }) =>
  mobileRefresh(await readJson(request), ip, appBuild)
);
