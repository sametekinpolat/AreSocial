import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { jwtVerify, SignJWT, type JWTHeaderParameters } from "jose";
import { MOBILE_AUTH_LIMITS } from "@aresocial/shared/validations/mobile-auth";

/**
 * Mobile tokens (#160). See docs/auth/mobile-sessions.md for the design.
 *
 * - Access token: a 15-minute HS256 JWT signed with `MOBILE_JWT_KEYS`, never
 *   with the web's `AUTH_SECRET`. Claims: `sub` user id, `sid` session id,
 *   `sv` sessionVersion, audience "mobile", issuer "aresocial".
 * - Refresh token: `<sessionId>.<32 random bytes, base64url>`. Only its
 *   SHA-256 hash is stored.
 */

const ISSUER = "aresocial";
const AUDIENCE = "mobile";
const MIN_SECRET_BYTES = 32;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class MobileAuthConfigError extends Error {}

type SigningKey = { kid: string; secret: Uint8Array };

let cached: { raw: string; keys: SigningKey[] } | null = null;

/**
 * `MOBILE_JWT_KEYS` is a comma-separated list of `kid:secret` pairs. The
 * first key signs new tokens; the others only verify, so a key can be
 * rotated by putting a new one first and removing the old one once its
 * tokens have expired (15 minutes). Each secret needs at least 32 bytes.
 */
export function signingKeys(raw = process.env.MOBILE_JWT_KEYS): SigningKey[] {
  if (!raw?.trim()) throw new MobileAuthConfigError("MOBILE_JWT_KEYS is not set.");
  if (cached?.raw === raw) return cached.keys;

  const keys = raw
    .split(",")
    .map((pair) => pair.trim())
    .filter(Boolean)
    .map((pair) => {
      const colon = pair.indexOf(":");
      const kid = pair.slice(0, colon);
      const secret = pair.slice(colon + 1);
      if (colon < 1 || !/^[\w-]+$/.test(kid)) throw new MobileAuthConfigError("MOBILE_JWT_KEYS entries must look like kid:secret.");
      if (Buffer.byteLength(secret) < MIN_SECRET_BYTES) {
        throw new MobileAuthConfigError(`MOBILE_JWT_KEYS secret "${kid}" must be at least ${MIN_SECRET_BYTES} bytes.`);
      }
      if (secret === process.env.AUTH_SECRET) throw new MobileAuthConfigError("MOBILE_JWT_KEYS must not reuse AUTH_SECRET.");
      return { kid, secret: new TextEncoder().encode(secret) };
    });

  if (keys.length === 0) throw new MobileAuthConfigError("MOBILE_JWT_KEYS is empty.");
  if (new Set(keys.map((k) => k.kid)).size !== keys.length) throw new MobileAuthConfigError("MOBILE_JWT_KEYS has a repeated kid.");
  cached = { raw, keys };
  return keys;
}

export type AccessClaims = { userId: string; sessionId: string; sessionVersion: number };

export async function signAccessToken(claims: AccessClaims, now = new Date()) {
  const [key] = signingKeys();
  const issuedAt = Math.floor(now.getTime() / 1000);
  const expiresAt = new Date((issuedAt + MOBILE_AUTH_LIMITS.accessTokenMinutes * 60) * 1000);
  const token = await new SignJWT({ sid: claims.sessionId, sv: claims.sessionVersion })
    .setProtectedHeader({ alg: "HS256", kid: key.kid, typ: "JWT" })
    .setSubject(claims.userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt(issuedAt)
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(key.secret);
  return { token, expiresAt };
}

/** The claims of a valid, unexpired access token, or null for anything else. */
export async function verifyAccessToken(token: string): Promise<AccessClaims | null> {
  const keys = signingKeys();
  try {
    const { payload } = await jwtVerify(
      token,
      (header: JWTHeaderParameters) => {
        const key = keys.find((k) => k.kid === header.kid);
        if (!key) throw new Error("Unknown key id");
        return key.secret;
      },
      { algorithms: ["HS256"], issuer: ISSUER, audience: AUDIENCE, requiredClaims: ["sub", "exp", "iat"] },
    );
    const { sub, sid, sv } = payload;
    if (typeof sub !== "string" || typeof sid !== "string" || !UUID.test(sid) || !Number.isInteger(sv)) return null;
    return { userId: sub, sessionId: sid, sessionVersion: sv as number };
  } catch {
    return null;
  }
}

export const isSessionId = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

/** A fresh session id and its first refresh token. */
export function newSession() {
  const sessionId = randomUUID();
  return { sessionId, refreshToken: newRefreshToken(sessionId) };
}

export function newRefreshToken(sessionId: string) {
  return `${sessionId}.${randomBytes(32).toString("base64url")}`;
}

export function hashRefreshToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** The session a refresh token claims to belong to, or null if it isn't shaped like one. */
export function refreshTokenSession(token: string): string | null {
  const [sessionId, secret, extra] = token.split(".");
  if (extra !== undefined || !sessionId || !secret || !UUID.test(sessionId) || !/^[\w-]{43}$/.test(secret)) return null;
  return sessionId.toLowerCase();
}

/** Compares a presented token with the stored hash in constant time. */
export function refreshTokenMatches(token: string, storedHash: string) {
  const presented = Buffer.from(hashRefreshToken(token), "hex");
  const stored = Buffer.from(storedHash, "hex");
  return presented.length === stored.length && timingSafeEqual(presented, stored);
}
