import { apiFail } from "@/lib/api/respond";

/** The token of an email link sent by the app (#272) or in a page's address, or undefined. Never logged. */
export function linkToken(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 && value.length <= 200 ? value : undefined;
}

/** Confirming a link signed out (#393). App versions from before the confirm step never send their sign-in, so it names a way out. */
export const LINK_LOGIN_REQUIRED = apiFail(
  "UNAUTHORIZED",
  "Log in to confirm this. If you're already logged in, update the app or open the link in your browser."
);
