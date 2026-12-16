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
