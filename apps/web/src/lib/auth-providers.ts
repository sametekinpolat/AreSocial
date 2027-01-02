import type { SignInProvider } from "@aresocial/shared/api";

/**
 * OAuth providers people can link in Settings → Sign-in methods (#147) and
 * then sign in with (#38). Providers never create accounts (#274).
 *
 * One entry per provider: adding one (#335) is an entry here, its icon in
 * components/auth/provider-icons.tsx, and its Auth.js provider in auth.ts.
 * A provider counts only when every env key it needs is set: otherwise it
 * isn't registered with Auth.js, and neither the sign-in page nor Settings
 * offers it.
 */
export const OAUTH_PROVIDERS = ["github", "microsoft-entra-id"] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

export const OAUTH_PROVIDER_INFO: Record<OAuthProvider, { label: string; env: readonly string[] }> = {
  github: { label: "GitHub", env: ["AUTH_GITHUB_ID", "AUTH_GITHUB_SECRET"] },
  "microsoft-entra-id": { label: "Microsoft", env: ["AUTH_MICROSOFT_ENTRA_ID_ID", "AUTH_MICROSOFT_ENTRA_ID_SECRET"] },
};

type Env = Record<string, string | undefined>;

export function isProviderConfigured(provider: OAuthProvider, env: Env = process.env): boolean {
  return OAUTH_PROVIDER_INFO[provider].env.every((key) => Boolean(env[key]));
}

/** The providers this deployment can sign in with, in display order. */
export function configuredOAuthProviders(env: Env = process.env): OAuthProvider[] {
  return OAUTH_PROVIDERS.filter((p) => isProviderConfigured(p, env));
}

export const isOAuthProvider = (value: unknown): value is OAuthProvider =>
  typeof value === "string" && (OAUTH_PROVIDERS as readonly string[]).includes(value);

/** How each sign-in method is named in emails and messages. */
export const PROVIDER_LABELS: Record<string, string> = {
  ...Object.fromEntries(OAUTH_PROVIDERS.map((p) => [p, OAUTH_PROVIDER_INFO[p].label])),
  credentials: "Email & password",
};
export const providerLabel = (id: string) => PROVIDER_LABELS[id] ?? id.charAt(0).toUpperCase() + id.slice(1);

/** Providers with their names, as the app gets them (#165). */
export const namedProviders = (ids: readonly string[]): SignInProvider[] => ids.map((id) => ({ id, label: providerLabel(id) }));
