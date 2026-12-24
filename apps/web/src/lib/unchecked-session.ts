import type { Session } from "next-auth";

/**
 * What the browser gets instead of its session when the server couldn't
 * check it (#388). It names nobody; SessionProvider keeps showing the last
 * known session and asks again.
 */
export const UNCHECKED_SESSION = { unchecked: true, expires: "" } as Session & { unchecked: true };

export const isUncheckedSession = (session: Session | null | undefined): boolean =>
  !!session && (session as { unchecked?: boolean }).unchecked === true;
