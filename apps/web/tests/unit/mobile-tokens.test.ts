import { describe, expect, it } from "vitest";
import {
  hashRefreshToken,
  isSessionId,
  newSession,
  refreshTokenMatches,
  refreshTokenSession,
  signingKeys,
} from "@/lib/mobile-auth/tokens";

/** Token helpers for mobile sign-in (#160). */

const SECRET = "x".repeat(32);

describe("signingKeys", () => {
  it("reads kid:secret pairs, first one signs", () => {
    const keys = signingKeys(`new:${SECRET}a, old:${SECRET}b`);
    expect(keys.map((k) => k.kid)).toEqual(["new", "old"]);
  });

  it("refuses missing, short, malformed and repeated keys", () => {
    expect(() => signingKeys("")).toThrow(/not set/);
    expect(() => signingKeys("k1:short")).toThrow(/at least 32 bytes/);
    expect(() => signingKeys(SECRET)).toThrow(/kid:secret/);
    expect(() => signingKeys(`bad kid:${SECRET}`)).toThrow(/kid:secret/);
    expect(() => signingKeys(`k1:${SECRET}a,k1:${SECRET}b`)).toThrow(/repeated kid/);
  });
});

describe("refresh tokens", () => {
  it("carry their session id and 32 random bytes", () => {
    const { sessionId, refreshToken } = newSession();
    expect(isSessionId(sessionId)).toBe(true);
    expect(refreshTokenSession(refreshToken)).toBe(sessionId);
    expect(refreshToken.split(".")[1]).toHaveLength(43);
    expect(newSession().refreshToken).not.toBe(refreshToken);
  });

  it("refuses anything not shaped like a token", () => {
    const { sessionId } = newSession();
    for (const token of ["", "abc", `${sessionId}`, `${sessionId}.short`, `not-a-uuid.${"a".repeat(43)}`, `${sessionId}.${"a".repeat(43)}.extra`]) {
      expect(refreshTokenSession(token)).toBeNull();
    }
  });

  it("matches only the token whose hash is stored", () => {
    const a = newSession().refreshToken;
    const b = newSession().refreshToken;
    expect(refreshTokenMatches(a, hashRefreshToken(a))).toBe(true);
    expect(refreshTokenMatches(b, hashRefreshToken(a))).toBe(false);
    expect(refreshTokenMatches(a, "not-hex")).toBe(false);
  });
});
