/**
 * OAuth providers people can sign in with, and connect in Settings → Sign-in
 * methods (#147). A provider counts only when its credentials are set, so a
 * deployment without GitHub keys never offers "Connect GitHub". Microsoft
 * (#38) joins this list when it is added to auth.ts.
 */
export const OAUTH_PROVIDERS = ["github"] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

const CONFIGURED: Record<OAuthProvider, () => boolean> = {
  github: () => Boolean(process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET),
};

/** The providers this deployment can sign in with. */
export function configuredOAuthProviders(): OAuthProvider[] {
  return OAUTH_PROVIDERS.filter((p) => CONFIGURED[p]());
}

export const isOAuthProvider = (value: unknown): value is OAuthProvider =>
  typeof value === "string" && (OAUTH_PROVIDERS as readonly string[]).includes(value);

/** How each provider is named in emails and messages. */
export const PROVIDER_LABELS: Record<string, string> = { github: "GitHub", credentials: "Email & password" };
export const providerLabel = (id: string) => PROVIDER_LABELS[id] ?? id.charAt(0).toUpperCase() + id.slice(1);
