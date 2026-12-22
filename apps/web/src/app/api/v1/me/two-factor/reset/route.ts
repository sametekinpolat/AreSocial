import { apiOk } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { cancelOwnTwoFactorReset } from "@/lib/services/two-factor";

/** Cancels a moderator's reset of your 2FA while it waits (#348). */
export const DELETE = withApi({ auth: "required" }, async ({ viewerId }) => {
  const result = await cancelOwnTwoFactorReset(viewerId);
  return result.ok ? apiOk({ message: result.message }) : result;
});
