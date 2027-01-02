import { cookies } from "next/headers";
import type { VerificationStatusResponse } from "@aresocial/shared/api";
import { auth } from "@/auth";
import { checkNetworkRateLimit, verificationStatusRateLimit } from "@/lib/rate-limit";
import { getRequestIp } from "@/lib/request-ip";
import { SIGNUP_PROOF_COOKIE, signupProofStatus } from "@/lib/services/signup-proof";
import { withUnavailable } from "@/lib/api/with-unavailable";

/**
 * The web's "check your email" page asks whether it can move on (#306).
 *
 * It lives under /verify because the sign-up proof cookie is scoped to that
 * path (#155): the cookie stays out of every other page and the API, and
 * scripts can't read it. `signed-in`: the link was opened in another tab of
 * this browser, which signed in (and spent the cookie). `verified`: opened
 * anywhere else. A missing, wrong or expired cookie answers `pending`, so it
 * reveals nothing about addresses.
 */
export const GET = withUnavailable(async () => {
  const { success } = await checkNetworkRateLimit(verificationStatusRateLimit, await getRequestIp());
  if (!success) return Response.json({ error: "Too many checks. Please wait a moment." }, { status: 429, headers: NO_STORE });

  const session = await auth();
  const status: VerificationStatusResponse = session?.user?.id
    ? { status: "signed-in" }
    : await signupProofStatus((await cookies()).get(SIGNUP_PROOF_COOKIE)?.value);
  return Response.json(status, { headers: NO_STORE });
});

const NO_STORE = { "Cache-Control": "no-store" };
