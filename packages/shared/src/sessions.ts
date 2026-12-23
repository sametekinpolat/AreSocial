/**
 * Settings → Devices (#266): every place an account is signed in, web
 * browsers and phones together. Shared so the web and the app describe a
 * session the same way.
 */

export type SessionKind = "web" | "mobile";

export type DeviceSession = {
  id: string;
  kind: SessionKind;
  /** "Chrome on Windows" for a browser, the phone's name for the app. */
  label: string;
  /** "iOS" or "Android" for the app; the OS for a browser when known. */
  platform: string | null;
  createdAt: string;
  lastUsedAt: string;
  /** The session's last address. Only ever shown to the account's owner. */
  ip: string | null;
  city: string | null;
  country: string | null;
  /** Network (ASN organisation) of the address, e.g. "Turk Telekom". */
  network: string | null;
  /** The session making this request ("This device"). */
  current: boolean;
};

export type DeviceSessionsResponse = { sessions: DeviceSession[] };

/** "Istanbul, Turkey", "Turkey", or "Unknown location". Comes from the IP address only. */
export function sessionPlace(session: Pick<DeviceSession, "city" | "country">): string {
  if (session.city && session.country) return `${session.city}, ${session.country}`;
  return session.country ?? session.city ?? "Unknown location";
}

/** "Istanbul, Turkey · Turk Telekom · 88.230.10.4": place, then network and address when known. */
export function sessionOrigin(session: Pick<DeviceSession, "city" | "country" | "network" | "ip">): string {
  return [sessionPlace(session), session.network, session.ip].filter(Boolean).join(" · ");
}

/* ── Signed out by the server (#303) ─────────────────────────────────────── */

/**
 * Why the server ended a session, as far as the client is told: enough to
 * say what happened, nothing about where or by whom.
 */
export type SignedOutReason = "password_changed" | "two_factor_changed" | "signed_out_elsewhere";

export const SIGNED_OUT_REASONS: readonly SignedOutReason[] = ["password_changed", "two_factor_changed", "signed_out_elsewhere"];

/** The one message for a session the server ended, on the web and in the app. */
export function signedOutMessage(reason?: SignedOutReason | null): string {
  switch (reason) {
    case "password_changed":
      return "You've been signed out because your password was changed. Log in again to continue.";
    case "two_factor_changed":
      return "You've been signed out because two-factor authentication was turned on or off for your account. Log in again to continue.";
    case "signed_out_elsewhere":
      return "This device was signed out from another device. Log in again to continue.";
    default:
      return "You've been signed out. Log in again to continue.";
  }
}
