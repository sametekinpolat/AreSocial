import { z } from "zod";
import { withApi } from "@/lib/api/with-api";
import { forgetTrustedDevice } from "@/lib/services/two-factor";

const Params = z.object({ id: z.uuid({ error: "That device isn't remembered." }) });

/** Forgets one remembered device (#348): it will be asked for a code again. */
export const DELETE = withApi(
  { auth: "required", params: Params, okStatus: 204 },
  async ({ viewerId, params }) => forgetTrustedDevice(viewerId, params.id)
);
