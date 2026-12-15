import { describe, expect, it } from "vitest";
import { authConfig } from "@/auth.config";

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
});
