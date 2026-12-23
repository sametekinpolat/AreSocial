import type { TrustedDevicesResponse } from "@aresocial/shared/api";
import { TRUSTED_DEVICE_HEADER } from "@aresocial/shared/two-factor";
import { TrustedDeviceTokenSchema } from "@aresocial/shared/validations/two-factor";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { forgetAllTrustedDevices, listTrustedDevices } from "@/lib/services/two-factor";

/**
 * Remembered devices (#348), for Settings → Devices. They skip the code,
 * never the password. The `x-trusted-device` header, with this phone's
 * token, marks its own row; a header because URLs end up in logs.
 */
export const GET = withApi(
  { auth: "required" },
  async ({ viewerId, request }): Promise<ApiResult<TrustedDevicesResponse>> => {
    const current = TrustedDeviceTokenSchema.safeParse(request.headers.get(TRUSTED_DEVICE_HEADER));
    return apiOk({ items: await listTrustedDevices(viewerId, current.data) });
  }
);

/** Forgets every remembered device. */
export const DELETE = withApi({ auth: "required" }, async ({ viewerId }) => {
  const result = await forgetAllTrustedDevices(viewerId);
  return result.ok ? apiOk({ message: result.message }) : result;
});
