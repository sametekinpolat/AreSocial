import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";

/**
 * Blocked files (#102), matched by the SHA-256 of their exact bytes.
 *
 * The worker refuses an upload whose file is on the list, before decoding
 * it. Global moderators add hashes (services/media.ts blockMediaHash),
 * usually from an evidence record, and existing copies are hidden at the
 * same time. An edited or re-encoded copy has a different hash, so this
 * stops re-uploads of the same file, not lookalikes (perceptual matching
 * is a separate, provider-based step; see docs/media).
 */

export { SHA256_PATTERN } from "@aresocial/shared/validations/media";

export function sha256Of(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export async function isBlockedHash(sha256: string): Promise<boolean> {
  return (await prisma.blockedMediaHash.count({ where: { sha256 } })) > 0;
}
