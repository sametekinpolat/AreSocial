import type { MessageResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { linkToken } from "@/lib/api/email-links";
import { apiFail, apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { verifyEmailToken } from "@/lib/services/account";

/**
 * Opens the sign-up verification link in the app (#272). Body: `token`.
 * Verifies only, like the web's page in a browser without the sign-up proof:
 * the app signs in afterwards.
 */
export const POST = withApi(
  { auth: "none", body: JsonObjectSchema },
  async ({ body }): Promise<ApiResult<MessageResponse>> => {
    const result = await verifyEmailToken(linkToken(body.token));
    if (!result.ok) return apiFail("INVALID", result.error);
    return apiOk({ message: result.alreadyVerified ? "Your email was already verified. Log in to continue." : "Your email is verified. Log in to continue." });
  }
);
