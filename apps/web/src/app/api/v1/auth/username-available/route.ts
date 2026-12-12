import type { UsernameAvailability } from "@aresocial/shared/api";
import { UsernameQuerySchema } from "@aresocial/shared/validations/api";
import { apiOk, type ApiResult } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { checkUsername } from "@/lib/services/users";

/** Whether `?username=` is free, taken or breaks the rules, for live checks while typing (#170). */
export const GET = withApi(
  { auth: "none", query: UsernameQuerySchema },
  async ({ query }): Promise<ApiResult<UsernameAvailability>> => {
    const check = await checkUsername(query.username);
    return apiOk(check ?? { status: "invalid", message: "Enter a username." });
  }
);
