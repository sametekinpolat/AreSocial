import { describe, expect, it } from "vitest";
import {
  OAUTH_PROVIDERS,
  configuredOAuthProviders,
  isOAuthProvider,
  isProviderConfigured,
  namedProviders,
  providerLabel,
} from "@/lib/auth-providers";
import { MICROSOFT_SCOPE, microsoftProfile, microsoftProvider } from "@/lib/auth/microsoft";
import { PROVIDER_ICONS } from "@/components/auth/provider-icons";

const MS = { AUTH_MICROSOFT_ENTRA_ID_ID: "id", AUTH_MICROSOFT_ENTRA_ID_SECRET: "secret" };
const GH = { AUTH_GITHUB_ID: "id", AUTH_GITHUB_SECRET: "secret" };

describe("OAuth providers (#38)", () => {
  it("counts a provider only when every key it needs is set", () => {
    expect(configuredOAuthProviders({})).toEqual([]);
    expect(configuredOAuthProviders(GH)).toEqual(["github"]);
    expect(configuredOAuthProviders({ ...GH, ...MS })).toEqual(["github", "microsoft-entra-id"]);
    expect(isProviderConfigured("microsoft-entra-id", { AUTH_MICROSOFT_ENTRA_ID_ID: "id" })).toBe(false);
    expect(isProviderConfigured("microsoft-entra-id", { ...MS, AUTH_MICROSOFT_ENTRA_ID_SECRET: "" })).toBe(false);
  });

  it("names and draws every provider on the list", () => {
    for (const p of OAUTH_PROVIDERS) expect(PROVIDER_ICONS[p]).toBeTypeOf("function");
    expect(providerLabel("microsoft-entra-id")).toBe("Microsoft");
    expect(providerLabel("github")).toBe("GitHub");
    expect(providerLabel("credentials")).toBe("Email & password");
    expect(namedProviders(["github", "microsoft-entra-id"])).toEqual([
      { id: "github", label: "GitHub" },
      { id: "microsoft-entra-id", label: "Microsoft" },
    ]);
    expect(isOAuthProvider("microsoft-entra-id")).toBe(true);
    expect(isOAuthProvider("google")).toBe(false);
  });
});

describe("Microsoft provider (#38)", () => {
  it("asks only for openid, profile and email", () => {
    const provider = microsoftProvider();
    expect(provider.id).toBe("microsoft-entra-id");
    expect(MICROSOFT_SCOPE.split(" ").sort()).toEqual(["email", "openid", "profile"]);
    expect(provider.options?.authorization).toEqual({ params: { scope: MICROSOFT_SCOPE } });
  });

  it("stores the Microsoft user id (oid), not the email, and fetches no photo", async () => {
    const claims = { oid: "oid-1", sub: "pairwise-sub", name: "Ada Lovelace", email: "ada@istanbularel.edu.tr" };
    expect(microsoftProfile(claims)).toEqual({ id: "oid-1", name: "Ada Lovelace", email: "ada@istanbularel.edu.tr", image: null });
    // The same person after the university changed their address: same account.
    expect(microsoftProfile({ ...claims, email: "ada.byron@istanbularel.edu.tr" }).id).toBe("oid-1");
    // Personal accounts may send the address only as preferred_username.
    expect(microsoftProfile({ oid: "oid-2", sub: "s", preferred_username: "ada@outlook.com" }).email).toBe("ada@outlook.com");

    const profile = microsoftProvider().options?.profile as (claims: unknown, tokens: unknown) => unknown;
    expect(await profile(claims, { access_token: "t" })).toEqual(microsoftProfile(claims));
  });
});
