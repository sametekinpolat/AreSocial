import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loginAction, loginTwoFactorAction } from "@/actions/auth";
import { handlers } from "@/auth";
import { loginCodeRateLimit, loginFailureRateLimit } from "@/lib/rate-limit";
import { LOGIN_LIMITED } from "@/lib/services/login";
import { limitTestIp, redisAvailable } from "./api-helpers";
import { makeUser } from "./factories";

/** The web's logins meet the limits per network whichever way they arrive (#406). */

const { jar, client } = vi.hoisted(() => {
  // auth.ts reads this when it loads.
  process.env.AUTH_URL = "http://localhost:3000";
  return { jar: new Map<string, string>(), client: { ip: "" } };
});
const ORIGIN = "http://localhost:3000";

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "user-agent": "login-limit-tests", "x-forwarded-for": client.ip }),
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => jar.set(name, value),
  }),
}));

const PASSWORD = "old-Password-for-tests-1";
const makeMember = async () => makeUser({ passwordHash: await bcrypt.hash(PASSWORD, 4) });
const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
};

/** Posts to Auth.js itself, without the login form's action, as anyone can. Returns the error code in the answer. */
async function postDirectly(provider: string, fields: Record<string, string>) {
  const send = (path: string, init: { method?: string; body?: string } = {}) =>
    new NextRequest(`${ORIGIN}/api/auth${path}`, {
      ...init,
      headers: {
        cookie: [...jar].map(([name, value]) => `${name}=${encodeURIComponent(value)}`).join("; "),
        "x-forwarded-for": client.ip,
        ...(init.body ? { "content-type": "application/x-www-form-urlencoded" } : {}),
      },
    });
  const csrf = await handlers.GET(send("/csrf"));
  for (const cookie of csrf.headers.getSetCookie()) {
    const [name, value] = cookie.split(";")[0].split("=");
    jar.set(name, decodeURIComponent(value));
  }
  const { csrfToken } = (await csrf.json()) as { csrfToken: string };
  const answer = await handlers.POST(
    send(`/callback/${provider}`, { method: "POST", body: new URLSearchParams({ csrfToken, ...fields }).toString() })
  );
  return new URL(answer.headers.get("location")!, ORIGIN).searchParams.get("code");
}

const hasRedis = await redisAvailable();
if (!hasRedis && process.env.REQUIRE_REDIS) throw new Error("REQUIRE_REDIS is set but Redis is unreachable.");

beforeEach(() => {
  jar.clear();
  client.ip = limitTestIp();
});

describe.skipIf(!hasRedis)("web login limits per network (Redis)", () => {
  it("counts wrong passwords from the form and from direct requests together", async () => {
    const [one, two, three] = [await makeMember(), await makeMember(), await makeMember()];
    await loginFailureRateLimit.penalty(client.ip, 48);
    expect(await loginAction(form({ identifier: one.email!, password: "wrong" }))).toEqual({ error: "Invalid credentials" });
    expect(await postDirectly("credentials", { identifier: two.email!, password: "wrong" })).toBe("credentials");

    // The 50 are used up: a right password is refused both ways.
    expect(await loginAction(form({ identifier: three.email!, password: PASSWORD }))).toEqual({ error: LOGIN_LIMITED.NETWORK_BUSY });
    expect(await postDirectly("credentials", { identifier: three.email!, password: PASSWORD })).toBe("rate_limited");

    client.ip = limitTestIp();
    expect(await postDirectly("credentials", { identifier: three.email!, password: PASSWORD })).toBeNull();
  });

  it("allows 120 two-factor codes a minute, from the form and from direct requests together", async () => {
    await loginCodeRateLimit.penalty(client.ip, 119);
    const step = { challenge: "x".repeat(40), code: "123456" };
    expect(await postDirectly("two-factor", step)).toBe("two_factor_expired");
    expect(await postDirectly("two-factor", step)).toBe("two_factor_failed");
    expect(await loginTwoFactorAction(form(step))).toEqual({ error: LOGIN_LIMITED.NETWORK_BUSY, expired: false });
    // Codes and passwords are counted apart, so 100 people with two-factor authentication fit in a minute.
    const user = await makeMember();
    expect(await loginAction(form({ identifier: user.email!, password: PASSWORD }))).toEqual({ success: true });
  });

  it("lets a web login through below the limits", async () => {
    const user = await makeMember();
    expect(await loginAction(form({ identifier: user.username!, password: PASSWORD }))).toEqual({ success: true });
  });
});
