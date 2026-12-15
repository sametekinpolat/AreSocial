import { withApi } from "@/lib/api/with-api";
import { mobileLogoutEverywhere } from "@/lib/services/mobile-auth";

/** Signs the account out on every device, web included (#160). Needs a valid access token. */
export const POST = withApi({ auth: "required", allowIncompleteOnboarding: true, allowPendingDeletion: true, okStatus: 204 }, async ({ viewerId }) =>
  mobileLogoutEverywhere(viewerId)
);
