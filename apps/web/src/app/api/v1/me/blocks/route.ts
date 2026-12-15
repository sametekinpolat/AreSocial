import { withApi } from "@/lib/api/with-api";
import { apiOk } from "@/lib/api/respond";
import { listBlockedUsers } from "@/lib/services/blocks";

/** The people you blocked (#89, #163), newest first, for Settings → Blocked people. */
export const GET = withApi({ auth: "required" }, async ({ viewerId }) => apiOk(await listBlockedUsers(viewerId)));
