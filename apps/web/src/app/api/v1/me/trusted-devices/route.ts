import type { TrustedDevicesResponse } from "@aresocial/shared/api";
import { TrustedDeviceTokenSchema } from "@aresocial/shared/validations/two-factor";
import { z } from "zod";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { forgetAllTrustedDevices, listTrustedDevices } from "@/lib/services/two-factor";

/** `?current=<token>` marks this phone's own remembered device. */
const Query = z.object({ current: TrustedDeviceTokenSchema.optional() });

/** Remembered devices (#348), for Settings → Devices. They skip the code, never the password. */
export const GET = withApi(
  { auth: "required", query: Query },
  async ({ viewerId, query }): Promise<ApiResult<TrustedDevicesResponse>> =>
    apiOk({ items: await listTrustedDevices(viewerId, query.current) })
);

/** Forgets every remembered device. */
export const DELETE = withApi({ auth: "required" }, async ({ viewerId }) => {
  const result = await forgetAllTrustedDevices(viewerId);
  return result.ok ? apiOk({ message: result.message }) : result;
});
