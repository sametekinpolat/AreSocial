import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { TwoFactorCodeSchema, TwoFactorLoginSchema } from "@aresocial/shared/validations/two-factor";
import {
  codeHash,
  decryptSecret,
  encryptSecret,
  formatRecoveryCode,
  newEmailCode,
  newRecoveryCode,
  TwoFactorConfigError,
} from "@/lib/two-factor/crypto";
import { base32Decode, base32Encode, matchTotp, newTotpSecret, totpCode, totpStep, totpUri } from "@/lib/two-factor/totp";

/** RFC 6238, appendix B: the SHA-1 secret is the ASCII bytes "12345678901234567890". */
const RFC_SECRET = base32Encode(Buffer.from("12345678901234567890"));

describe("authenticator codes (#348)", () => {
  it("match the RFC 6238 test vectors (last 6 of the 8 digits)", () => {
    expect(totpCode(RFC_SECRET, totpStep(59_000))).toBe("287082");
    expect(totpCode(RFC_SECRET, totpStep(1_111_111_109_000))).toBe("081804");
    expect(totpCode(RFC_SECRET, totpStep(1_234_567_890_000))).toBe("005924");
    expect(totpCode(RFC_SECRET, totpStep(2_000_000_000_000))).toBe("279037");
  });

  it("round-trips base32 and makes 160-bit secrets", () => {
    const bytes = Buffer.from("any bytes at all \u00ff");
    expect(base32Decode(base32Encode(bytes))).toEqual(bytes);
    expect(base32Decode(newTotpSecret())).toHaveLength(20);
    expect(base32Decode("jbsw y3dp-ehpk 3pxp")).toEqual(base32Decode("JBSWY3DPEHPK3PXP"));
  });

  it("accepts one step early or late, and nothing further", () => {
    const now = 1_700_000_000_000;
    const step = totpStep(now);
    expect(matchTotp(RFC_SECRET, totpCode(RFC_SECRET, step), now, null)).toBe(step);
    expect(matchTotp(RFC_SECRET, totpCode(RFC_SECRET, step - 1), now, null)).toBe(step - 1);
    expect(matchTotp(RFC_SECRET, totpCode(RFC_SECRET, step + 1), now, null)).toBe(step + 1);
    expect(matchTotp(RFC_SECRET, totpCode(RFC_SECRET, step - 2), now, null)).toBeNull();
    expect(matchTotp(RFC_SECRET, totpCode(RFC_SECRET, step + 2), now, null)).toBeNull();
  });

  it("refuses a code from a step already used, or an earlier one", () => {
    const now = 1_700_000_000_000;
    const step = totpStep(now);
    const code = totpCode(RFC_SECRET, step);
    expect(matchTotp(RFC_SECRET, code, now, step)).toBeNull();
    expect(matchTotp(RFC_SECRET, totpCode(RFC_SECRET, step - 1), now, step)).toBeNull();
    expect(matchTotp(RFC_SECRET, code, now, step - 1)).toBe(step);
  });

  it("refuses codes of the wrong shape", () => {
    const now = 1_700_000_000_000;
    expect(matchTotp(RFC_SECRET, "12345", now, null)).toBeNull();
    expect(matchTotp(RFC_SECRET, "abcdef", now, null)).toBeNull();
  });

  it("builds an otpauth link the apps read", () => {
    const uri = new URL(totpUri("JBSWY3DPEHPK3PXP", "maya"));
    expect(uri.protocol).toBe("otpauth:");
    expect(uri.host).toBe("totp");
    expect(decodeURIComponent(uri.pathname)).toBe("/AreSocial:maya");
    expect(Object.fromEntries(uri.searchParams)).toEqual({
      secret: "JBSWY3DPEHPK3PXP",
      issuer: "AreSocial",
      algorithm: "SHA1",
      digits: "6",
      period: "30",
    });
  });
});

describe("two-factor secrets and hashes (#348)", () => {
  const saved = { key: process.env.TWO_FACTOR_ENCRYPTION_KEY, auth: process.env.AUTH_SECRET, deploy: process.env.DEPLOY_ENV };
  beforeEach(() => {
    process.env.AUTH_SECRET = "unit-test-auth-secret";
    delete process.env.TWO_FACTOR_ENCRYPTION_KEY;
    delete process.env.DEPLOY_ENV;
  });
  afterEach(() => {
    for (const [name, value] of [["TWO_FACTOR_ENCRYPTION_KEY", saved.key], ["AUTH_SECRET", saved.auth], ["DEPLOY_ENV", saved.deploy]] as const) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  it("encrypts authenticator secrets so they round-trip and differ every time", () => {
    const a = encryptSecret("JBSWY3DPEHPK3PXP");
    const b = encryptSecret("JBSWY3DPEHPK3PXP");
    expect(a).not.toBe(b);
    expect(a.startsWith("v1.")).toBe(true);
    expect(a).not.toContain("JBSWY3DPEHPK3PXP");
    expect(decryptSecret(a)).toBe("JBSWY3DPEHPK3PXP");
  });

  it("refuses a tampered secret, and one read with another key", () => {
    const stored = encryptSecret("JBSWY3DPEHPK3PXP");
    const [v, iv, tag, data] = stored.split(".");
    const flipped = Buffer.from(data, "base64url");
    flipped[0] ^= 1;
    expect(() => decryptSecret([v, iv, tag, flipped.toString("base64url")].join("."))).toThrow();

    process.env.TWO_FACTOR_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64url");
    expect(() => decryptSecret(stored)).toThrow();
  });

  it("needs the key on a deployed server, and a 32-byte one", () => {
    process.env.DEPLOY_ENV = "staging";
    expect(() => encryptSecret("x")).toThrow(TwoFactorConfigError);
    process.env.TWO_FACTOR_ENCRYPTION_KEY = Buffer.alloc(16).toString("base64url");
    expect(() => encryptSecret("x")).toThrow(/32 bytes/);
    process.env.TWO_FACTOR_ENCRYPTION_KEY = Buffer.alloc(32, 1).toString("base64url");
    expect(decryptSecret(encryptSecret("x"))).toBe("x");
  });

  it("hashes codes per account and kind, so one hash says nothing about another", () => {
    expect(codeHash("user-a", "email", "123456")).toBe(codeHash("user-a", "email", "123456"));
    expect(codeHash("user-a", "email", "123456")).not.toBe(codeHash("user-b", "email", "123456"));
    expect(codeHash("user-a", "email", "123456")).not.toBe(codeHash("user-a", "recovery", "123456"));
  });

  it("makes 6-digit email codes and readable recovery codes", () => {
    for (let i = 0; i < 50; i++) expect(newEmailCode()).toMatch(/^\d{6}$/);
    const code = newRecoveryCode();
    expect(code).toMatch(/^[a-z2-9]{10}$/);
    expect(code).not.toMatch(/[01ilo]/);
    expect(formatRecoveryCode("abcdefghjk")).toBe("abcde-fghjk");
  });
});

describe("code input (#348)", () => {
  it("drops spaces and dashes and lower-cases, for both kinds of code", () => {
    expect(TwoFactorCodeSchema.parse(" 123 456 ")).toBe("123456");
    expect(TwoFactorCodeSchema.parse("ABCDE-FGHJK")).toBe("abcdefghjk");
  });

  it("refuses anything that is neither", () => {
    for (const bad of ["", "12345", "1234567", "abcdef", "abcde-fghj", "x".repeat(60)]) {
      expect(TwoFactorCodeSchema.safeParse(bad).success).toBe(false);
    }
  });

  it("reads 'Remember this device' from JSON and from a form", () => {
    const base = { challenge: "c".repeat(43), code: "123456" };
    expect(TwoFactorLoginSchema.parse({ ...base, rememberDevice: true }).rememberDevice).toBe(true);
    expect(TwoFactorLoginSchema.parse({ ...base, rememberDevice: "on" }).rememberDevice).toBe(true);
    expect(TwoFactorLoginSchema.parse({ ...base, rememberDevice: "false" }).rememberDevice).toBe(false);
    expect(TwoFactorLoginSchema.parse(base).rememberDevice).toBe(false);
  });
});
