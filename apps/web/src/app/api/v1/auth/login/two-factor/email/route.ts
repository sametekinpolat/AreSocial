import { apiFail, apiOk, readJson } from "@/lib/api/respond";
import { withApi } from "@/lib/api/with-api";
import { sendSignInEmailCode } from "@/lib/services/two-factor";

/** "Email me a code" on the code step (#348). Body: challenge. */
export const POST = withApi({ auth: "none" }, async ({ request }) => {
  const result = await sendSignInEmailCode(await readJson(request));
  if (result.ok) return apiOk({ message: result.message });
  return result.code === "NOT_FOUND" ? apiFail("UNAUTHORIZED", result.error) : result;
});
