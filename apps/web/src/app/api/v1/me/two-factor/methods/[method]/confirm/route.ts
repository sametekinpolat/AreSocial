import type { TwoFactorChangedResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { TwoFactorMethodSchema } from "@aresocial/shared/validations/two-factor";
import { z } from "zod";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { actingPhone, twoFactorChangedResponse } from "@/lib/api/two-factor";
import { confirmMethod } from "@/lib/services/two-factor";

const Params = z.object({ method: TwoFactorMethodSchema });

/**
 * Confirms a new method with its first code (#348). Body: code. The first
 * method turns 2FA on: the answer carries the recovery codes (show them
 * once) and a new access token, since every other device is signed out.
 */
export const POST = withApi(
  { auth: "required", params: Params, body: JsonObjectSchema },
  async ({ viewer, params, body }): Promise<ApiResult<TwoFactorChangedResponse>> => {
    const result = await confirmMethod(viewer.userId, params.method, body, actingPhone(viewer));
    return result.ok ? apiOk(await twoFactorChangedResponse(viewer, result.data)) : result;
  }
);
