import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { TWO_FACTOR_LIMITS } from "@aresocial/shared/validations/two-factor";

/**
 * Authenticator-app codes (RFC 6238, #348): HMAC-SHA1, 6 digits, 30-second
 * steps, the defaults every authenticator app uses. Written here rather
 * than taken from a package: it is a few lines on node:crypto.
 */

const STEP_MS = TWO_FACTOR_LIMITS.totpStepSeconds * 1000;
const DIGITS = TWO_FACTOR_LIMITS.codeDigits;
const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** A new secret: 20 random bytes (160 bits, RFC 4226's recommendation), in base32 for typing in. */
export function newTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

export function base32Encode(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(text: string): Buffer {
  const clean = text.replace(/[\s=-]/g, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of clean) {
    const index = BASE32.indexOf(char);
    if (index === -1) throw new Error("Invalid base32 secret");
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** The time step `now` falls in. */
export const totpStep = (now: number) => Math.floor(now / STEP_MS);

/** The code for one step (RFC 4226 dynamic truncation). */
export function totpCode(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = mac[mac.length - 1] & 0x0f;
  const binary = mac.readUInt32BE(offset) & 0x7fffffff;
  return String(binary % 10 ** DIGITS).padStart(DIGITS, "0");
}

/**
 * The step `code` belongs to, within `totpWindow` steps of `now`, or null.
 * A step at or before `lastUsedStep` is refused, so a code (or an older
 * one) can't be used twice.
 */
export function matchTotp(secret: string, code: string, now: number, lastUsedStep: number | null): number | null {
  if (!/^\d+$/.test(code) || code.length !== DIGITS) return null;
  const current = totpStep(now);
  const given = Buffer.from(code);
  let found: number | null = null;
  // Check every step in the window, so the time taken says nothing about which matched.
  for (let delta = -TWO_FACTOR_LIMITS.totpWindow; delta <= TWO_FACTOR_LIMITS.totpWindow; delta++) {
    const step = current + delta;
    if (timingSafeEqual(Buffer.from(totpCode(secret, step)), given) && found === null) found = step;
  }
  if (found === null) return null;
  if (lastUsedStep !== null && found <= lastUsedStep) return null;
  return found;
}

/** The `otpauth://` link for the QR code and "Open in authenticator app". */
export function totpUri(secret: string, accountName: string, issuer = "AreSocial"): string {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(accountName)}`;
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: "SHA1",
    digits: String(DIGITS),
    period: String(TWO_FACTOR_LIMITS.totpStepSeconds),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}
