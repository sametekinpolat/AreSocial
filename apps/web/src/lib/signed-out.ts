import { SIGNED_OUT_REASONS, type SignedOutReason } from "@aresocial/shared/sessions";

/**
 * The browser's "your session ended" marker (#303).
 *
 * When a request arrives with a session the server no longer accepts (the
 * password changed, the browser was signed out from Settings → Devices),
 * the jwt callback sets this short-lived cookie on the response. It holds
 * only the reason. The client watches for it, so any action, API call or
 * session refetch that hits an ended session switches the page to
 * signed-out without asking the server again.
 */
export const SIGNED_OUT_COOKIE = "aresocial.signed-out";

/** Seconds the marker lives: long enough for the page to notice it. */
export const SIGNED_OUT_COOKIE_MAX_AGE_S = 300;

/** The value for "ended, reason unknown". */
export const UNKNOWN_REASON = "ended";

/** A marker value as a reason: undefined when it isn't a marker, null when the reason is unknown. */
export function parseSignedOutMarker(value: string | undefined): SignedOutReason | null | undefined {
  if (value === undefined) return undefined;
  return SIGNED_OUT_REASONS.find((reason) => reason === value) ?? null;
}
