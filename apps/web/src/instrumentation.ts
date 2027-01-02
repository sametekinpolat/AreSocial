import type { Instrumentation } from "next";

/**
 * Runs once when the server starts, before it takes requests. Settings that
 * would make the app behave wrongly stop it here instead.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { checkDeployEnv } = await import("@/lib/deploy-env");
  checkDeployEnv("web");
  const { checkStaffDomainsConfig } = await import("@/lib/staff-domains");
  checkStaffDomainsConfig();
  const { checkUniversityDomainsConfig } = await import("@/lib/university");
  checkUniversityDomainsConfig();
}

/**
 * Reports errors in pages, server actions and the web's own routes (#453).
 * `withApi` and `guard` answer theirs themselves, so those never get here.
 * Next.js already logs these. Only the route's pattern is passed on, never
 * the request: its address and headers hold tokens and cookies.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportError } = await import("@/lib/report-error");
  reportError(`next ${context.routeType}`, error, { route: context.routePath, log: false });
};
