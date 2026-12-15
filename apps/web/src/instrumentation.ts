/**
 * Runs once when the server starts, before it takes requests. Settings that
 * would make the app behave wrongly stop it here instead.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { checkStaffDomainsConfig } = await import("@/lib/staff-domains");
  checkStaffDomainsConfig();
}
