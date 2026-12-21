import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";

/**
 * Microsoft sign-in (#38), for any Microsoft account: school, work or
 * personal. Auth.js's own provider on the `common` endpoint: after the code
 * exchange it re-reads the user's own tenant from the ID token's `tid` and
 * checks the token against that issuer.
 *
 * Two overrides keep it to what linking needs:
 * - only `openid profile email` (the default adds `User.Read`);
 * - the account is the Microsoft user id (`oid`), which survives an email
 *   change, and no profile photo is fetched (the default downloads it on
 *   every sign-in).
 *
 * Keys: AUTH_MICROSOFT_ENTRA_ID_ID and AUTH_MICROSOFT_ENTRA_ID_SECRET (read
 * by Auth.js). AUTH_MICROSOFT_ENTRA_ID_ISSUER is left unset for `common`.
 */
export const MICROSOFT_SCOPE = "openid profile email";

/** The ID token claims we read. `oid` is missing only for tokens we never ask for. */
export type MicrosoftClaims = { oid?: string; sub: string; name?: string; email?: string; preferred_username?: string };

export function microsoftProfile(claims: MicrosoftClaims) {
  return {
    id: claims.oid ?? claims.sub,
    name: claims.name ?? null,
    email: claims.email ?? claims.preferred_username ?? null,
    image: null,
  };
}

export function microsoftProvider() {
  return MicrosoftEntraID({
    authorization: { params: { scope: MICROSOFT_SCOPE } },
    profile: (claims) => microsoftProfile(claims as MicrosoftClaims),
  });
}
