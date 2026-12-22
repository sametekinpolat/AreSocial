import type { TotpSetupResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { TwoFactorMethodSchema } from "@aresocial/shared/validations/two-factor";
import { z } from "zod";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { actingPhone } from "@/lib/api/two-factor";
import { removeMethod, startEmailSetup, startTotpSetup } from "@/lib/services/two-factor";

const Params = z.object({ method: TwoFactorMethodSchema });

/**
 * Starts adding a method (#348). Body: password. `totp` answers with the secret and the
 * `otpauth://` link; `email` sends a code to the account address. Either is
 * confirmed with its first code at `…/confirm`.
 */
export const POST = withApi(
  { auth: "required", params: Params, body: JsonObjectSchema },
  async ({ viewerId, params, body }): Promise<ApiResult<TotpSetupResponse | { message: string }>> => {
    if (params.method === "totp") return startTotpSetup(viewerId, body);
    const result = await startEmailSetup(viewerId, body);
    return result.ok ? apiOk({ message: result.message }) : result;
  }
);

/** Removes a method. Body: password, code. The last method can't be removed: turn 2FA off instead. */
export const DELETE = withApi(
  { auth: "required", params: Params, body: JsonObjectSchema },
  async ({ viewer, params, body }): Promise<ApiResult<{ message: string }>> => {
    const result = await removeMethod(viewer.userId, params.method, body, actingPhone(viewer));
    return result.ok ? apiOk({ message: result.message }) : result;
  }
);
