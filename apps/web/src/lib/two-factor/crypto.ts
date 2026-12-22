import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, randomInt } from "node:crypto";
import { TWO_FACTOR_LIMITS } from "@aresocial/shared/validations/two-factor";

/**
 * Secrets and hashes for two-factor authentication (#348).
 *
 * - Authenticator secrets are encrypted with AES-256-GCM. The key is
 *   TWO_FACTOR_ENCRYPTION_KEY (32 bytes, base64url), required on deployed
 *   servers (deploy-env.ts). Locally and in tests, without it, a key is
 *   derived from AUTH_SECRET so nothing extra needs setting up.
 * - Email codes and recovery codes are short, so a plain hash could be
 *   reversed by trying every code. They are kept as an HMAC under AUTH_SECRET
 *   instead, bound to the account, so a copy of the database holds nothing
 *   usable.
 * - Challenge and remembered-device tokens are 32 random bytes: SHA-256 is
 *   enough, as for emailed links (lib/tokens.ts).
 */

export class TwoFactorConfigError extends Error {}

const FORMAT = "v1";

function encryptionKey(): Buffer {
  const configured = process.env.TWO_FACTOR_ENCRYPTION_KEY?.trim();
  if (configured) {
    const key = Buffer.from(configured, "base64url");
    if (key.length !== 32) throw new TwoFactorConfigError("TWO_FACTOR_ENCRYPTION_KEY must be 32 bytes, base64url");
    return key;
  }
  if (process.env.DEPLOY_ENV?.trim()) throw new TwoFactorConfigError("TWO_FACTOR_ENCRYPTION_KEY is not set");
  return Buffer.from(hkdfSync("sha256", authSecret(), "", "aresocial two-factor secrets", 32));
}

function authSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new TwoFactorConfigError("AUTH_SECRET is not set");
  return secret;
}

/** `v1.<iv>.<tag>.<ciphertext>`, each base64url. The prefix leaves room for a new key or format. */
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [FORMAT, iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(".");
}

export function decryptSecret(stored: string): string {
  const [format, iv, tag, data] = stored.split(".");
  if (format !== FORMAT || !iv || !tag || !data) throw new TwoFactorConfigError("Unknown two-factor secret format");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}

/** What is stored for an email or recovery code of this account. */
export function codeHash(userId: string, kind: "email" | "recovery", code: string): string {
  return createHmac("sha256", authSecret()).update(`two-factor:${kind}:${userId}:${code}`).digest("base64url");
}

/** A random token for a challenge, a remembered device or a reset's cancel link. */
export const newToken = () => randomBytes(32).toString("base64url");

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** A 6-digit email code. */
export const newEmailCode = () => String(randomInt(0, 10 ** TWO_FACTOR_LIMITS.codeDigits)).padStart(TWO_FACTOR_LIMITS.codeDigits, "0");

/** Letters and digits without look-alikes (0/o, 1/l/i). */
const RECOVERY_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** A recovery code as stored and compared: ten characters, no dash. */
export function newRecoveryCode(): string {
  let code = "";
  for (let i = 0; i < TWO_FACTOR_LIMITS.recoveryCodeLength; i++) code += RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)];
  return code;
}

/** How a recovery code is shown: `k7m2p-x9q4w`. */
export const formatRecoveryCode = (code: string) => `${code.slice(0, 5)}-${code.slice(5)}`;
