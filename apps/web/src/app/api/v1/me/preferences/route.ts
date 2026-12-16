import type { MessageResponse } from "@aresocial/shared/api";
import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { updatePreferences } from "@/lib/services/settings";

/** Saves your theme (#269): `{ theme: "light" | "dark" | "system" }`, shared with the web. */
export const PUT = withApi(
  { auth: "required", body: JsonObjectSchema },
  async ({ viewerId, body }): Promise<ApiResult<MessageResponse>> => {
    const result = await updatePreferences(viewerId, { theme: body.theme });
    return result.ok ? apiOk({ message: result.message }) : result;
  }
);
