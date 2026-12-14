import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";

/**
 * Emailed tokens (#213). Every kind (sign-up verification, email change,
 * password reset) is 32 random bytes, and VerificationToken keeps only its
 * SHA-256 hash: the emailed link holds the only copy, so a copy of the
 * database or a backup holds no working links.
 */

/** A new random token for an emailed link. */
export const newEmailToken = () => randomBytes(32).toString("base64url");

/** What VerificationToken stores for `token`. */
export const hashEmailToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Sign-up verification links last an hour. */
export const VERIFICATION_TTL_MS = 3600 * 1000;

/**
 * Removes every expired token, of any kind. Run whenever a new token is made,
 * so expired rows don't pile up waiting for someone to open them (#213).
 */
export async function deleteExpiredTokens(now = new Date()) {
  await prisma.verificationToken.deleteMany({ where: { expires: { lt: now } } });
}

/**
 * Replaces the address's sign-up verification token. Returns the raw token
 * for the email; only its hash is stored.
 */
export const generateVerificationToken = async (email: string) => {
  const token = newEmailToken();
  const expires = new Date(Date.now() + VERIFICATION_TTL_MS);

  await deleteExpiredTokens();
  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier: email } }),
    prisma.verificationToken.create({ data: { identifier: email, token: hashEmailToken(token), expires } }),
  ]);
  return { identifier: email, token, expires };
};
