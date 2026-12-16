/**
 * Closed beta (#249): who may create an account. BETA_ALLOWED_EMAILS is a
 * comma-separated list of addresses (ada@example.com) and whole domains
 * (@uni.edu.tr). Unset or empty means everyone, as in local development.
 *
 * Checked when an account is created, by email sign-up (web and mobile
 * share registerUser): after the university rule (#274), and as the
 * invitation list for addresses outside the university domains.
 */

type Env = Record<string, string | undefined>;

export const BETA_CLOSED_MESSAGE = "AreSocial is in a closed beta. Sign-up is by invitation only.";

function allowList(env: Env): string[] {
  return (env.BETA_ALLOWED_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * An address outside the university domains may sign up only when it is
 * listed here (#274): the closed-beta list doubles as the invitation list.
 * Unlike isBetaAllowed, an empty list invites nobody.
 */
export function isInvitedEmail(email: string | null | undefined, env: Env = process.env): boolean {
  return allowList(env).length > 0 && isBetaAllowed(email, env);
}

export function isBetaAllowed(email: string | null | undefined, env: Env = process.env): boolean {
  const list = allowList(env);
  if (list.length === 0) return true;
  const address = email?.trim().toLowerCase();
  if (!address) return false;
  const domain = address.slice(address.lastIndexOf("@"));
  return list.some((entry) => (entry.startsWith("@") ? entry === domain : entry === address));
}
