import type { TwoFactorChangedResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { actingPhone, twoFactorChangedResponse } from "@/lib/api/two-factor";
import { renewRecoveryCodes } from "@/lib/services/two-factor";

/** A new set of recovery codes (#348); the old ones stop working. Body: password, code. */
export const POST = withApi(
  { auth: "required", body: JsonObjectSchema },
  async ({ viewer, body }): Promise<ApiResult<TwoFactorChangedResponse>> => {
    const result = await renewRecoveryCodes(viewer.userId, body, actingPhone(viewer));
    return result.ok ? apiOk(await twoFactorChangedResponse(viewer, result.data)) : result;
  }
);
