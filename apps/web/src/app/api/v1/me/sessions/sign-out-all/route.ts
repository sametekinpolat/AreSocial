import { withApi } from "@/lib/api/with-api";
import { endOtherSessions } from "@/lib/services/sessions";

/** Signs out every browser and phone except this one (#266). */
export const POST = withApi({ auth: "required", limit: "session", okStatus: 204 }, async ({ viewer }) =>
  endOtherSessions(viewer.userId, { kind: "mobile", id: viewer.sessionId })
);
