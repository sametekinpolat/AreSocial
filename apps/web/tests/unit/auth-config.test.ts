import { describe, expect, it, vi } from "vitest";
import { authConfig } from "@/auth.config";
import { AUTH_PAGES } from "@/lib/auth-redirect";

// The proxy builds Auth.js when it loads; only its matcher is read here.
vi.mock("next-auth", () => ({ default: () => ({ auth: vi.fn() }) }));

type JwtParams = Parameters<typeof authConfig.callbacks.jwt>[0];

describe("authConfig jwt callback (#198)", () => {
  it("copies nothing from an update() payload", async () => {
    const token = { id: "u1", username: undefined, mustSetPassword: true, mustChooseUsername: false };
    const out = await authConfig.callbacks.jwt({
      token: { ...token },
      trigger: "update",
      session: { username: "forged", mustSetPassword: false, mustChooseUsername: false },
    } as unknown as JwtParams);
    expect(out).toEqual(token);
  });

  it("stamps the account's fields at sign-in", async () => {
    const out = await authConfig.callbacks.jwt({
      token: {},
      user: { id: "u1", username: "ada", mustSetPassword: false, mustChooseUsername: true },
      trigger: "signIn",
    } as unknown as JwtParams);
    expect(out).toMatchObject({ id: "u1", username: "ada", mustSetPassword: false, mustChooseUsername: true });
  });
});

type AuthorizedParams = Parameters<typeof authConfig.callbacks.authorized>[0];

function authorized(url: string, signedIn: boolean) {
  return authConfig.callbacks.authorized({
    auth: signedIn ? { user: { id: "u1", username: "ada" }, expires: "" } : null,
    request: { nextUrl: new URL(url) },
  } as unknown as AuthorizedParams);
}

describe("authConfig authorized callback: failed Connect (#147)", () => {
  it("sends a signed-in user's /login?error=… back to Settings with the error", () => {
    const res = authorized("http://localhost/login?error=OAuthAccountNotLinked", true);
    expect(res).toBeInstanceOf(Response);
    expect((res as Response).headers.get("location")).toBe(
      "http://localhost/settings/account?signInError=OAuthAccountNotLinked#sign-in-methods"
    );
  });

  it("leaves the login page alone for guests, errors or not", () => {
    expect(authorized("http://localhost/login?error=OAuthAccountNotLinked", false)).toBe(true);
    expect(authorized("http://localhost/login", false)).toBe(true);
  });

  it("still sends a signed-in user without an error where they meant to go", () => {
    const res = authorized("http://localhost/login?callbackUrl=%2Fsettings%2Fprofile", true) as Response;
    expect(res.headers.get("location")).toBe("http://localhost/settings/profile");
  });

  it.each(AUTH_PAGES)("sends a signed-in user on %s home when the return address isn't a page of ours (#402)", (page) => {
    for (const to of ["/\t/evil.example", "/.//evil.example", "/\t/["]) {
      const res = authorized(`http://localhost${page}?callbackUrl=${encodeURIComponent(to)}`, true) as Response;
      expect(res.headers.get("location")).toBe("http://localhost/");
    }
  });
});

describe("authConfig authorized callback: legal pages (#307)", () => {
  const gated = (user: Record<string, unknown>, url: string) =>
    authConfig.callbacks.authorized({
      auth: { user: { id: "u1", ...user }, expires: "" },
      request: { nextUrl: new URL(url) },
    } as unknown as AuthorizedParams);

  it.each(["/terms", "/privacy", "/faq", "/about"])("lets every account read %s, whatever it still has to do", (path) => {
    for (const user of [{ mustSetPassword: true }, { mustChooseUsername: true }, { deletionScheduledAt: "2027-01-01" }]) {
      expect(gated(user, `http://localhost${path}`)).toBe(true);
    }
    expect(authorized(`http://localhost${path}`, false)).toBe(true);
  });

  it("still sends the same accounts to their gate from other pages", () => {
    expect(gated({ mustChooseUsername: true }, "http://localhost/terms-of-something")).toBeInstanceOf(Response);
    expect(gated({ mustSetPassword: true }, "http://localhost/")).toBeInstanceOf(Response);
  });
});

describe("the proxy's matcher", () => {
  const runs = async (path: string) => {
    const { config } = await import("@/proxy");
    return config.matcher.some((pattern) => new RegExp(`^${pattern}$`).test(path));
  };

  it("covers every page, whatever its address ends in (#469)", async () => {
    for (const path of ["/", "/u/ada", "/u/ada.png", "/communities/chess/comments/1/title", "/settings/account"]) {
      expect(await runs(path), path).toBe(true);
    }
  });

  it("leaves out the API and Next.js's own files", async () => {
    for (const path of ["/api/v1/me", "/api/unread", "/_next/static/chunk.js", "/_next/image", "/.well-known/assetlinks.json"]) {
      expect(await runs(path), path).toBe(false);
    }
  });
});
