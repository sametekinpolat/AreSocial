import { JsonObjectSchema } from "@aresocial/shared/validations/api";
import { withApi } from "@/lib/api/with-api";
import { updateProfile } from "@/lib/services/settings";

/** Changes your display name; an empty one clears it (#163). Same rules as the web's profile settings. */
export const PATCH = withApi({ auth: "required", body: JsonObjectSchema }, ({ viewerId, body }) =>
  updateProfile(viewerId, { name: body.name })
);
