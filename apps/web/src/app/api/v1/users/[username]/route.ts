import { UserParamsSchema } from "@aresocial/shared/validations/api";
import { withApi } from "@/lib/api/with-api";
import { getProfileForApi } from "@/lib/services/users";

/** A profile's header, stats and communities (#163). Posts and comments: `/posts`, `/comments`. */
export const GET = withApi({ auth: "optional", params: UserParamsSchema }, ({ viewerId, params }) =>
  getProfileForApi(params.username, viewerId)
);
