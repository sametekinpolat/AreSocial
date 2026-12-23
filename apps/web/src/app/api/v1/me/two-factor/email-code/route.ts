import { apiOk } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { sendSettingsEmailCode } from "@/lib/services/two-factor";

/** Emails a code for confirming a change in Settings (#348), for accounts with email codes. */
export const POST = withApi({ auth: "required" }, async ({ viewerId }) => {
  const result = await sendSettingsEmailCode(viewerId);
  return result.ok ? apiOk({ message: result.message }) : result;
});
