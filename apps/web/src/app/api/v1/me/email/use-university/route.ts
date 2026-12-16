import type { EmailAddresses } from "@aresocial/shared/api";
import type { ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { getEmailAddresses } from "@/lib/services/email-addresses";
import { useUniversityAsContact } from "@/lib/services/settings";

/** Makes the proven university address the contact address again (#274). */
export const POST = withApi({ auth: "required" }, async ({ viewerId }): Promise<ApiResult<EmailAddresses>> => {
  const result = await useUniversityAsContact(viewerId);
  return result.ok ? getEmailAddresses(viewerId) : result;
});
