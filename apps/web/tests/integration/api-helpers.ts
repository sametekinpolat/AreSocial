import bcrypt from "bcryptjs";
import Redis from "ioredis";
import { expect } from "vitest";
import { POST as loginRoute } from "@/app/api/v1/auth/login/route";
import type { ApiError, MobileLoginResponse } from "@aresocial/shared/api";
import { makeUser } from "./factories";

/** Helpers for calling `/api/v1` route handlers the way Next.js does (#161). */

export const PASSWORD = "api-Password-for-tests-1";

/** A fresh IP per request, so the general per-IP limit only matters where a test wants it. */
export const freshIp = () => `10.161.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250) + 1}`;

/**
 * An IP for a test that uses up a limit on purpose. Outside freshIp's range:
 * an exhausted address stays blocked in Redis for the limit's window, and a
 * later test's random freshIp() must never land on it.
 */
export const limitTestIp = () => `10.162.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250) + 1}`;

export type Call = { token?: string; query?: Record<string, string>; ip?: string };

export function request(path: string, { token, query, ip }: Call = {}, init: RequestInit = {}) {
  const url = new URL(`http://localhost${path}`);
  for (const [k, v] of Object.entries(query ?? {})) url.searchParams.set(k, v);
  const headers = new Headers(init.headers);
  headers.set("x-forwarded-for", ip ?? freshIp());
  if (token) headers.set("authorization", `Bearer ${token}`);
  return new Request(url, { ...init, headers });
}

/** A JSON POST request. */
export const postJson = (path: string, body: unknown, call: Call = {}) =>
  request(path, call, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

/** A JSON PUT request. */
export const putJson = (path: string, body: unknown, call: Call = {}) =>
  request(path, call, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

/** A JSON PATCH request. */
export const patchJson = (path: string, body: unknown, call: Call = {}) =>
  request(path, call, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export const ctx = (params: Record<string, string> = {}) => ({ params: Promise.resolve(params) });

export async function json<T>(response: Response, status: number): Promise<T> {
  const body = response.status === 204 ? null : await response.json();
  expect(response.status, JSON.stringify(body)).toBe(status);
  expect(response.headers.get("cache-control")).toBe("no-store");
  return body as T;
}

export async function errorCode(response: Response, status: number) {
  return (await json<ApiError>(response, status)).error.code;
}

export const makeAppUser = async (overrides: Parameters<typeof makeUser>[0] = {}) =>
  makeUser({ ...overrides, passwordHash: await bcrypt.hash(PASSWORD, 4) });

/** Signs a user in through the login route. */
export async function signInAs(user: { email: string | null }) {
  const response = await loginRoute(
    postJson("/api/v1/auth/login", { identifier: user.email, password: PASSWORD, deviceName: "Test phone", platform: "ios" })
  );
  return json<MobileLoginResponse>(response, 200);
}

/** Signs a user in and returns the access token. */
export const tokenFor = async (user: { email: string | null }) => (await signInAs(user)).accessToken;

export async function redisAvailable() {
  const redis = new Redis(process.env.REDIS_URL!, { lazyConnect: true, maxRetriesPerRequest: 1, enableOfflineQueue: false });
  try {
    await redis.connect();
    await redis.ping();
    return true;
  } catch {
    return false;
  } finally {
    redis.disconnect();
  }
}
